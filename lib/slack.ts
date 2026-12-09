import crypto from 'node:crypto';
import { WebClient } from '@slack/web-api';
import { config } from './config';
import { kv } from './kv';
import type { Announcement } from './data/types';

const bot = () => (config.slack.botToken ? new WebClient(config.slack.botToken) : undefined);
/** The rep's own user token, so kickoff messages come FROM the rep, not a bot. */
const asRep = () => (config.slack.userToken ? new WebClient(config.slack.userToken) : undefined);

export interface PendingChannel {
  channelId: string;
  channelName: string;
  accountName: string;
  invitedEmails: string[];
  kickoffMessage: string;
  createdAt: string;
  kickoffPostedAt?: string;
  mock?: boolean;
}

const channelKey = (id: string) => `shared-channel:${id}`;

export function slackChannelName(accountName: string) {
  const slug = accountName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
  return `vercel-${slug}`;
}

/**
 * Create a Slack Connect channel for a prospect, add the rep, send external
 * invites, and remember the kickoff message so we can post it the moment the
 * prospect joins (see /api/slack/events).
 */
export async function createSharedChannel(input: {
  accountName: string;
  emails: string[];
  kickoffMessage: string;
}): Promise<PendingChannel> {
  const client = bot();
  const channelName = slackChannelName(input.accountName);

  if (!client) {
    const pending: PendingChannel = {
      channelId: `CMOCK${Date.now().toString(36).toUpperCase()}`,
      channelName,
      accountName: input.accountName,
      invitedEmails: input.emails,
      kickoffMessage: input.kickoffMessage,
      createdAt: new Date().toISOString(),
      mock: true,
    };
    await kv.set(channelKey(pending.channelId), pending, 60 * 60 * 24 * 30);
    return pending;
  }

  let channelId: string;
  try {
    const created = await client.conversations.create({ name: channelName, is_private: false });
    channelId = created.channel!.id!;
  } catch (err) {
    // Name taken: reuse with a suffix rather than failing the rep's one click.
    if ((err as { data?: { error?: string } }).data?.error !== 'name_taken') throw err;
    const created = await client.conversations.create({ name: `${channelName}-${Date.now().toString(36).slice(-4)}`, is_private: false });
    channelId = created.channel!.id!;
  }

  if (config.rep.slackUserId) {
    await client.conversations.invite({ channel: channelId, users: config.rep.slackUserId });
  }
  // Slack Connect invites are sent one email per call.
  for (const email of input.emails) {
    await client.conversations.inviteShared({ channel: channelId, emails: [email], external_limited: true });
  }

  const pending: PendingChannel = {
    channelId,
    channelName,
    accountName: input.accountName,
    invitedEmails: input.emails,
    kickoffMessage: input.kickoffMessage,
    createdAt: new Date().toISOString(),
  };
  await kv.set(channelKey(channelId), pending, 60 * 60 * 24 * 30);
  return pending;
}

/** Post the kickoff once (idempotent across duplicate join events). */
export async function postKickoffIfPending(channelId: string, joinedUserId?: string) {
  const pending = await kv.get<PendingChannel>(channelKey(channelId));
  if (!pending) return { posted: false as const, reason: 'not-a-tracked-channel' };
  if (pending.kickoffPostedAt) return { posted: false as const, reason: 'already-posted' };
  if (joinedUserId && joinedUserId === config.rep.slackUserId) return { posted: false as const, reason: 'rep-joined' };

  const text = joinedUserId ? pending.kickoffMessage.replace(/\{\{prospect\}\}/g, `<@${joinedUserId}>`) : pending.kickoffMessage.replace(/\{\{prospect\}\}/g, 'there');

  if (!pending.mock) {
    const client = asRep() ?? bot();
    if (!client) return { posted: false as const, reason: 'slack-not-configured' };
    await client.chat.postMessage({ channel: channelId, text });
  }
  pending.kickoffPostedAt = new Date().toISOString();
  await kv.set(channelKey(channelId), pending, 60 * 60 * 24 * 30);
  return { posted: true as const, text, asRep: Boolean(asRep()), mock: Boolean(pending.mock) };
}

export async function getPendingChannel(channelId: string) {
  return kv.get<PendingChannel>(channelKey(channelId));
}

async function resolveChannelId(client: WebClient, name: string) {
  const clean = name.replace(/^#/, '');
  let cursor: string | undefined;
  do {
    const page = await client.conversations.list({ limit: 1000, cursor, exclude_archived: true, types: 'public_channel' });
    const hit = page.channels?.find((c) => c.name === clean);
    if (hit?.id) return hit.id;
    cursor = page.response_metadata?.next_cursor || undefined;
  } while (cursor);
  throw new Error(`Slack channel #${clean} not found (is the bot a member?)`);
}

export async function readChannel(name: string, days: number): Promise<Announcement[] | undefined> {
  const client = bot();
  if (!client) return undefined;
  const channel = await resolveChannelId(client, name);
  const oldest = String(Math.floor((Date.now() - days * 86_400_000) / 1000));
  const history = await client.conversations.history({ channel, oldest, limit: 200 });
  return (history.messages ?? [])
    .filter((m) => m.text && !m.subtype)
    .map((m) => ({
      id: m.ts!,
      postedAt: new Date(Number(m.ts) * 1000).toISOString(),
      author: m.user ?? 'unknown',
      text: m.text!,
      source: 'slack' as const,
    }));
}

export async function dmRep(text: string) {
  const client = bot();
  if (!client || !config.rep.slackUserId) return { sent: false };
  await client.chat.postMessage({ channel: config.rep.slackUserId, text });
  return { sent: true };
}

/** https://api.slack.com/authentication/verifying-requests-from-slack */
export function verifySlackSignature(rawBody: string, timestamp: string | null, signature: string | null) {
  const secret = config.slack.signingSecret;
  if (!secret || !timestamp || !signature) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 60 * 5) return false;
  const expected = `v0=${crypto.createHmac('sha256', secret).update(`v0:${timestamp}:${rawBody}`).digest('hex')}`;
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

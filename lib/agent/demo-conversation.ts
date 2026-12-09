/**
 * Conversation awareness for the scripted demo brain: turns follow-ups like
 * "yes", "do it", "what about Ridgeline?" or "open a channel with them" into
 * explicit commands, using the previous answer and the account in focus.
 */
import { mockAccounts } from '../data/mock';
import type { Account } from '../data/types';

type Part = { type: string; text?: string; toolName?: string; input?: unknown };
type Msg = { role: string; content: string | Part[] };

const textOf = (m: Msg) =>
  typeof m.content === 'string' ? m.content : m.content.filter((p) => p.type === 'text').map((p) => p.text ?? '').join('\n');

/** Account mentioned by name, domain word or contact first name. */
export function accountInText(text: string): Account | undefined {
  const t = text.toLowerCase();
  return (
    mockAccounts.find((a) => t.includes(a.name.toLowerCase()) || new RegExp(`\\b${a.name.toLowerCase().split(' ')[0]}\\b`).test(t)) ??
    mockAccounts.find((a) => a.contacts.some((c) => new RegExp(`\\b${c.name.split(' ')[0].toLowerCase()}\\b`).test(t)))
  );
}

export interface History {
  lastAssistantText: string;
  lastAccount?: Account;
}

export function readHistory(prompt: Msg[], lastUser: number): History {
  const before = prompt.slice(0, Math.max(0, lastUser));
  let prevUser = -1;
  before.forEach((m, i) => { if (m.role === 'user') prevUser = i; });
  const lastAssistantText = before
    .slice(prevUser + 1)
    .filter((m) => m.role === 'assistant')
    .map(textOf)
    .filter(Boolean)
    .at(-1) ?? '';

  // Most recent account the conversation acted on (tool inputs), else named in text.
  let lastAccount: Account | undefined;
  for (let i = before.length - 1; i >= 0 && !lastAccount; i--) {
    const m = before[i];
    if (typeof m.content !== 'string') {
      for (const p of [...m.content].reverse()) {
        if (p.type !== 'tool-call') continue;
        const input = (typeof p.input === 'string' ? safeJson(p.input) : p.input) as { account?: string; accountName?: string } | undefined;
        const name = input?.account ?? input?.accountName;
        if (name) { lastAccount = accountInText(name); if (lastAccount) break; }
      }
    }
    if (!lastAccount && m.role === 'user') lastAccount = accountInText(textOf(m));
  }
  return { lastAssistantText, lastAccount };
}

function safeJson(s: string) {
  try { return JSON.parse(s) as unknown; } catch { return undefined; }
}

const AFFIRM = /^(y|ya|yes|yeah|yep|yup|sure|ok|okay|k|please|pls|do it|go|go ahead|let'?s do it|let'?s go|sounds good|perfect|great|absolutely|definitely|for sure|yes please|sure thing|do that|that works|ship it|send it)\b/i;
const NEGATE = /^(no|nope|nah|not now|no thanks|skip|pass|later|not yet|maybe later)\b/i;
const THANKS = /^(thanks|thank you|thx|ty|cheers|appreciate it|awesome|nice|cool|love it|amazing)\b/i;
const GREETING = /^(hi|hello|hey|yo|good (morning|afternoon|evening))\b/i;

export type Rewrite =
  | { kind: 'command'; text: string }
  | { kind: 'negative' | 'thanks' | 'greeting' | 'no-offer' };

/** What did the previous answer offer? Returns an explicit command, or undefined. */
export function offerToCommand(lastAssistantText: string, lastAccount?: Account): string | undefined {
  const paras = lastAssistantText.trim().split(/\n\s*\n/);
  const last = paras.at(-1) ?? '';
  const ask = /\?\s*\**\s*$/.test(last.trim()) || /\bsay\b|\bwant\b/i.test(last) ? last : '';
  if (!ask) return undefined;

  const play = ask.match(/run the ["“*]*(.+?)["”*]* play/i)?.[1];
  if (play) return `Run the "${play.replace(/^["“]|["”]$/g, '')}" play on my matched accounts`;

  const rank = ask.match(/#\s?(\d)/)?.[1];
  const named = accountInText(ask);
  const target = rank ? `my #${rank} account` : named?.name ?? lastAccount?.name ?? 'my #1 account';

  if (/slack connect|shared channel/i.test(ask)) return `Open a shared Slack channel with ${target}`;
  if (/draft|email|outreach|dm\b|linkedin/i.test(ask)) return `Draft an email and a LinkedIn DM for ${target}`;
  if (/accounts/i.test(ask)) return 'Top 5 accounts I should reach out to this week';
  if (/plan/i.test(ask)) return 'Help me get to 10 meetings this week';
  return undefined;
}

const PRONOUN = /\b(them|they|their|it|this account|that account|that one|this one|him|her|this company|that company)\b/i;

export function rewriteFollowUp(userText: string, h: History): Rewrite {
  const t = userText.trim();
  const short = t.split(/\s+/).length <= 6;
  if (short && AFFIRM.test(t)) {
    const cmd = offerToCommand(h.lastAssistantText, h.lastAccount);
    return cmd ? { kind: 'command', text: cmd } : { kind: 'no-offer' };
  }
  if (short && NEGATE.test(t)) return { kind: 'negative' };
  if (short && THANKS.test(t)) return { kind: 'thanks' };
  if (short && GREETING.test(t) && !/how am i/i.test(t)) return { kind: 'greeting' };
  // "open a channel with them", "draft one for that account"
  if (h.lastAccount && PRONOUN.test(t) && !accountInText(t)) {
    return { kind: 'command', text: t.replace(PRONOUN, h.lastAccount.name) };
  }
  return { kind: 'command', text: t };
}

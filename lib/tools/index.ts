import { tool } from 'ai';
import { z } from 'zod';
import { integrationStatus } from '../config';
import { findAccount, scoreAccount, topAccounts } from '../services/accounts';
import { scanCompetitorNews } from '../services/competitors';
import { getLeadingIndicators } from '../services/leading-indicators';
import { getRepBenchmarks, getTopSequences } from '../services/playbook';
import { findPlay, getPlays } from '../services/plays';
import { getRecentReleases } from '../services/releases';
import { createSharedChannel } from '../slack';

export const getLeadingIndicatorsTool = tool({
  description:
    "Get the rep's Leading Indicators for the current week against plan: first meetings booked (plan 10.8/wk, min 9.9), first meetings held (9.2, min 8.4), SQOs (3.7, min 3.4), pipeline ($137K, min $126K), SQO→Stage 2 (50%), total meetings (~23). Each has week-to-date actual, plan pace by now, pace, and quarter-to-date average, plus the quarter bookings forecast vs. the $550K commit. Use first whenever the rep asks how they're doing.",
  inputSchema: z.object({}),
  execute: async () => getLeadingIndicators(),
});

export const getTopAccountsTool = tool({
  description:
    'Rank the rep\'s accounts by buying signals (usage spikes, funding, web/pricing visits, competitor on stack, hiring, intent, renewal windows) and return the top N with the reasons behind each score.',
  inputSchema: z.object({ limit: z.number().int().min(1).max(20).default(5) }),
  execute: async ({ limit }) => {
    const { ranked, source } = await topAccounts(limit);
    return {
      source,
      accounts: ranked.map(({ account, score, reasons, topSignal }) => ({
        id: account.id,
        name: account.name,
        domain: account.domain,
        segment: account.segment,
        industry: account.industry,
        currentStack: account.currentStack,
        score,
        topSignal: topSignal?.detail,
        reasons,
        contacts: account.contacts,
      })),
    };
  },
});

export const getAccountDetailTool = tool({
  description: 'Full detail for one account (signals, contacts, stack, last touch) to pick an outreach angle.',
  inputSchema: z.object({ account: z.string().describe('Account name, domain or id') }),
  execute: async ({ account }) => {
    const found = await findAccount(account);
    if (!found) return { error: `No account matching "${account}"` };
    return { ...found, ...scoreAccount(found), account: undefined };
  },
});

export const presentDraftTool = tool({
  description:
    'Present a ready-to-ship outreach draft to the rep. ALWAYS use this instead of writing drafts in plain text, so the rep gets copy / open-in-mail buttons. Call once per draft.',
  inputSchema: z.object({
    accountName: z.string(),
    channel: z.enum(['email', 'linkedin', 'slack']),
    to: z.object({ name: z.string(), title: z.string().optional(), email: z.string().optional() }),
    subject: z.string().optional().describe('Email only. Under 6 words, lowercase is fine.'),
    body: z.string().describe('Plain text. Email < 120 words, DM < 60 words. Ends with one low-friction ask.'),
    angle: z.string().describe('One line: the angle and the signal it is grounded in'),
  }),
  execute: async (draft) => {
    const mailto =
      draft.channel === 'email' && draft.to.email
        ? `mailto:${encodeURIComponent(draft.to.email)}?subject=${encodeURIComponent(draft.subject ?? '')}&body=${encodeURIComponent(draft.body)}`
        : undefined;
    return { ...draft, mailto, readyToShip: true };
  },
});

export const createSharedSlackChannelTool = tool({
  description:
    'Create a Slack Connect channel with a prospect, invite them by email, and queue a kickoff message that is auto-posted AS THE REP the moment they join. Requires the rep to approve.',
  inputSchema: z.object({
    accountName: z.string(),
    emails: z.array(z.string().email()).min(1).max(5),
    kickoffMessage: z
      .string()
      .describe('Sent as the rep when the prospect joins. Use {{prospect}} to @mention whoever joined. Warm, specific, < 50 words, one question.'),
  }),
  execute: async (input) => {
    const pending = await createSharedChannel(input);
    return {
      channelId: pending.channelId,
      channelName: pending.channelName,
      invited: pending.invitedEmails,
      kickoffQueued: pending.kickoffMessage,
      mock: Boolean(pending.mock),
    };
  },
});

export const getWhatsWorkingTool = tool({
  description:
    "What's working in pipeline generation right now: Outreach sequences with the best reply/meeting rates, and what the top Leading-Indicator reps do differently vs the team median.",
  inputSchema: z.object({}),
  execute: async () => {
    const [seq, bench] = await Promise.all([getTopSequences(5), getRepBenchmarks()]);
    return { sequences: seq.sequences, sequencesSource: seq.source, repBenchmarks: bench.benchmarks, benchmarksSource: bench.source };
  },
});

export const getRecentReleasesTool = tool({
  description: 'Recent posts from #edp-announcements (new Vercel releases, offers, enablement) to build PG plays around new value.',
  inputSchema: z.object({ days: z.number().int().min(1).max(60).default(14) }),
  execute: async ({ days }) => getRecentReleases(days),
});

export const getCompetitorNewsTool = tool({
  description: 'Latest competitor news useful for sales (pricing changes, outages, deprecations, launches). Cached for 12h; set refresh to force a new web scan.',
  inputSchema: z.object({
    competitors: z.array(z.string()).optional(),
    refresh: z.boolean().default(false),
  }),
  execute: async ({ competitors, refresh }) => scanCompetitorNews({ competitors, force: refresh }),
});

export const getIntegrationStatusTool = tool({
  description: 'Which data sources are live vs. running on demo data. Use if the rep asks where numbers come from.',
  inputSchema: z.object({}),
  execute: async () => integrationStatus(),
});

export const getPlaysTool = tool({
  description:
    "The plays library: what's working across GTM teams, mined automatically from Slack win threads, team meeting notes, Salesforce and Outreach. Each play has proof (meetings, reply rate vs baseline, pipeline), steps, a template, and the rep's matching accounts.",
  inputSchema: z.object({}),
  execute: async () => {
    const { plays, stats } = await getPlays();
    return {
      stats,
      plays: plays.map((p) => ({
        id: p.id, name: p.name, category: p.category, status: p.status, summary: p.summary,
        proof: p.proof, usedBy: p.usedBy, matches: p.matches, appliesToAllReplies: p.appliesToAllReplies, quote: p.quote,
      })),
    };
  },
});

export const getPlayDetailTool = tool({
  description: 'Load one play (steps, template, proof, sources) and the rep\'s accounts it matches, to run it. Then draft one presentDraft per matched account using the template.',
  inputSchema: z.object({ play: z.string().describe('Play name or id') }),
  execute: async ({ play }) => (await findPlay(play)) ?? { error: `No play matching "${play}"` },
});

export const staticTools = {
  getPlays: getPlaysTool,
  getPlayDetail: getPlayDetailTool,
  getLeadingIndicators: getLeadingIndicatorsTool,
  getTopAccounts: getTopAccountsTool,
  getAccountDetail: getAccountDetailTool,
  presentDraft: presentDraftTool,
  createSharedSlackChannel: createSharedSlackChannelTool,
  getWhatsWorking: getWhatsWorkingTool,
  getRecentReleases: getRecentReleasesTool,
  getCompetitorNews: getCompetitorNewsTool,
  getIntegrationStatus: getIntegrationStatusTool,
};

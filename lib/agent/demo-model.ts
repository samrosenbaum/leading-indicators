/**
 * Scripted "demo brain" used when AGENT_MODE != 'live'. It's a real AI SDK
 * language model, so the ToolLoopAgent, tools, approval gate and UI all run
 * exactly as in production. Only the decision-making is scripted: route the
 * rep's question to tools, then write the answer from the tool results.
 */
import { simulateReadableStream } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { mockAccounts } from '../data/mock';
import type { Account, Announcement, LeadingIndicatorSnapshot, RepBenchmark, SequenceStat } from '../data/types';
import { config } from '../config';
import { topAccounts } from '../services/accounts';
import { ACCOUNT_PLAYS, PRIMARY_PLAY, RELEASE_PLAYS, TEMPLATE_VARS } from './demo-content';
import type { PlayWithMatches } from '../services/plays';
import { mockBenchmarks } from '../data/mock';
import { mockPlays } from '../data/plays';
import { accountInText, readHistory, rewriteFollowUp, type History } from './demo-conversation';

type Part = { type: string; text?: string; toolName?: string; output?: { type: string; value?: unknown } };
type Msg = { role: string; content: string | Part[] };
type ToolCall = { toolName: string; input: unknown };
type Results = Map<string, unknown>; // toolName -> output (latest)
type Decision = { calls: ToolCall[] } | { text: string };

const usage = {
  inputTokens: { total: 0, noCache: 0, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 0, text: 0, reasoning: undefined },
};

const pct = (n: number) => `${Math.round(n * 100)}%`;
const money = (n: number) => (n >= 1000 ? `$${Math.round(n / 1000)}k` : `$${n}`);
const firstName = () => config.rep.name.split(' ')[0];

// ---------------------------------------------------------------------------
// Intent routing
// ---------------------------------------------------------------------------
type Intent = 'peer' | 'account' | 'negative' | 'thanks' | 'greeting' | 'no-offer' | 'unknown' | 'runPlay' | 'plays' | 'slack' | 'draft' | 'releases' | 'competitors' | 'working' | 'plan' | 'accounts' | 'status' | 'help';

const PEER = /\b(jordan|casey|riley|mei|hiro|sam ortiz|priya natarajan|leo brandt|ana silva|marcus webb|top reps? (doing|book)|leaderboard|best rep|other reps?|my peers|team median)\b/;

function classify(text: string): Intent {
  const t = text.toLowerCase();
  if (/\brun (the |this )?.*play\b/.test(t)) return 'runPlay';
  if (PEER.test(t)) return 'peer';
  if (/slack|shared channel|connect channel/.test(t)) return 'slack';
  if (/draft|email|\bdm\b|linkedin|write .*(message|note)|outreach (for|to)/.test(t)) return 'draft';
  if (/release|edp|announce|launch|new vercel|shipped|new value/.test(t)) return 'releases';
  if (/\bplays?\b|playbook|across (other )?teams|replicate/.test(t)) return 'plays';
  if (/competitor|cloudflare|netlify|amplify|akamai|news/.test(t)) return 'competitors';
  if (/working|top reps|sequence|best reps|differently|strateg|copy what/.test(t)) return 'working';
  if (/plan|get to 10|close the gap|hit (my|the) (goal|number)|numbers up|get my numbers|help me get/.test(t)) return 'plan';
  if (/account|reach out|who should|prospect|target|top \d|top five/.test(t)) return 'accounts';
  if (/how am i|leading indicator|my pace|my meetings|meetings this week|this week|status|my numbers|where do i stand|on track/.test(t)) return 'status';
  if (accountInText(t)) return 'account';
  if (/what can you|help|how does this work|what do you do/.test(t)) return 'help';
  return 'unknown';
}

/** Account named in the message, or the Nth-ranked one ("#2", "second"), or #1. */
async function resolveAccount(text: string, lastAccount?: Account): Promise<Account> {
  const t = text.toLowerCase();
  const named = accountInText(t);
  if (named) return named;
  const explicit = /#\s?\d|number \d|top \d account|\b(top|first|best|second|third|fourth|fifth)\b/.test(t);
  if (!explicit && lastAccount) return lastAccount;
  const ord = t.match(/#\s?(\d)|number (\d)|top (\d) account/);
  const words: Record<string, number> = { second: 2, third: 3, fourth: 4, fifth: 5 };
  const wordHit = Object.keys(words).find((w) => t.includes(w));
  const n = ord ? Number(ord[1] ?? ord[2] ?? ord[3]) : wordHit ? words[wordHit] : 1;
  const { ranked } = await topAccounts(5);
  return (ranked[Math.min(n, ranked.length) - 1] ?? ranked[0]).account;
}

async function decide(intent: Intent, userText: string, results: Results, h: History): Promise<Decision> {
  const has = (n: string) => results.has(n);
  switch (intent) {
    case 'status':
      if (!has('getLeadingIndicators')) return { calls: [{ toolName: 'getLeadingIndicators', input: {} }] };
      return { text: statusText(results.get('getLeadingIndicators') as LeadingIndicatorSnapshot) };

    case 'accounts':
      if (!has('getTopAccounts')) return { calls: [{ toolName: 'getTopAccounts', input: { limit: 5 } }] };
      return { text: accountsText(results.get('getTopAccounts') as TopAccountsOut) };

    case 'draft': {
      const account = await resolveAccount(userText, h.lastAccount);
      if (!has('getAccountDetail')) return { calls: [{ toolName: 'getAccountDetail', input: { account: account.name } }] };
      if (!has('presentDraft')) return { calls: draftCalls(account) };
      return { text: draftFollowUp(account) };
    }

    case 'slack': {
      const account = await resolveAccount(userText, h.lastAccount);
      const play = ACCOUNT_PLAYS[account.id];
      if (!has('getAccountDetail')) return { calls: [{ toolName: 'getAccountDetail', input: { account: account.name } }] };
      if (!has('createSharedSlackChannel')) {
        const contact = account.contacts[play?.contactIndex ?? 0];
        return {
          calls: [{
            toolName: 'createSharedSlackChannel',
            input: {
              accountName: account.name,
              emails: [contact.email],
              kickoffMessage: play?.kickoff ?? `Hey {{prospect}} 👋 thanks for joining! Wanted a faster line than email. What's the #1 thing on your team's plate this quarter?`,
            },
          }],
        };
      }
      const out = results.get('createSharedSlackChannel');
      if (out === DENIED) return { text: `No problem, I won't create the channel. Want me to draft an email to ${account.name} instead?` };
      const o = out as { channelName: string; invited: string[] };
      return {
        text: `Done. **#${o.channelName}** is live and the Slack Connect invite went to ${o.invited.join(', ')}.

Your kickoff posts **as you** the moment they accept, so it reads like you sent it (preview above). I'll let you know when they reply.

**Tip from the top reps:** Jordan Park opens a Slack Connect channel on every first reply. His channels convert to a meeting about 2x more often than email threads.

Want me to draft outreach for your #2 account next?`,
      };
    }

    case 'account': {
      const account = await resolveAccount(userText, h.lastAccount);
      if (!has('getAccountDetail')) return { calls: [{ toolName: 'getAccountDetail', input: { account: account.name } }] };
      return { text: await accountBrief(account) };
    }

    case 'peer':
      if (!has('getWhatsWorking')) return { calls: [{ toolName: 'getWhatsWorking', input: {} }] };
      return { text: peerText(userText) };

    case 'negative':
      return { text: `No problem. A few other things I can do from here:\n\n- **"Who should I reach out to?"** for your top accounts this week\n- **"What plays are working across other teams?"**\n- **"Help me get to ${config.weeklyMeetingGoal} this week"** for a day-by-day plan` };

    case 'thanks':
      return { text: `Anytime, ${firstName()}. Want me to pull your top 5 accounts for this week next?` };

    case 'greeting':
      return { text: `Hey ${firstName()} 👋 You're at **6 of ${config.weeklyMeetingGoal}** meetings this week. Want me to pull the 5 accounts with the strongest signals so we can close the gap?` };

    case 'no-offer':
      return { text: `Happy to. Here's where I'd go next:\n\n- **"Who should I reach out to?"** for your top accounts this week\n- **"Run the Cloudflare pricing play"**, the newest play that fits your book\n- **"Help me get to ${config.weeklyMeetingGoal} this week"** for a day-by-day plan` };

    case 'unknown':
      return { text: `I don't have data on that in this workspace yet. I can see your meetings and pace, account signals, Outreach sequences, the rep leaderboard, the plays library, #edp-announcements, and competitor news.\n\nTry **"Who should I reach out to?"**, **"What about BrightPath?"**, or **"What is Jordan doing differently?"**` };

    case 'plays':
      if (!has('getPlays')) return { calls: [{ toolName: 'getPlays', input: {} }] };
      return { text: playsText(results.get('getPlays') as { plays: PlayWithMatches[] }) };

    case 'runPlay': {
      if (!has('getPlayDetail')) return { calls: [{ toolName: 'getPlayDetail', input: { play: extractPlayName(userText) } }] };
      const play = results.get('getPlayDetail') as PlayWithMatches | { error: string };
      if ('error' in play) return { text: `I couldn't find that play. Open **Plays** in the sidebar to browse what's working.` };
      if (play.appliesToAllReplies) {
        return { text: `**${play.name}** runs on replies, not on a signal, so there's nothing to draft yet. Next time a prospect replies to any play, just say *"open a Slack Connect channel with them"* and I'll set it up with a kickoff in one click.\n\nIt's the habit with the biggest lift on the team: opportunities with a shared channel close **2.1x** more often.` };
      }
      if (!play.matches.length) return { text: `**${play.name}** doesn't match any accounts in your book right now. I'll flag it the moment one of your accounts shows the trigger signal.` };
      if (!has('presentDraft')) return { calls: await playDraftCalls(play) };
      return { text: runPlayText(play) };
    }

    case 'working':
      if (!has('getWhatsWorking')) return { calls: [{ toolName: 'getWhatsWorking', input: {} }] };
      return { text: workingText(results.get('getWhatsWorking') as WorkingOut) };

    case 'releases':
      if (!has('getRecentReleases')) return { calls: [{ toolName: 'getRecentReleases', input: { days: 14 } }] };
      return { text: releasesText(results.get('getRecentReleases') as { announcements: Announcement[] }) };

    case 'competitors':
      if (!has('getCompetitorNews')) return { calls: [{ toolName: 'getCompetitorNews', input: { refresh: false } }, { toolName: 'getTopAccounts', input: { limit: 8 } }] };
      return { text: competitorText(results.get('getCompetitorNews') as CompetitorOut, results.get('getTopAccounts') as TopAccountsOut) };

    case 'plan':
      if (!has('getLeadingIndicators'))
        return { calls: [{ toolName: 'getLeadingIndicators', input: {} }, { toolName: 'getTopAccounts', input: { limit: 5 } }, { toolName: 'getWhatsWorking', input: {} }] };
      return { text: planText(results.get('getLeadingIndicators') as LeadingIndicatorSnapshot, results.get('getTopAccounts') as TopAccountsOut) };

    default:
      return {
        text: `I'm your Leading Indicators coach. I can:

- **Check your week.** Meetings held and booked against your goal of ${config.weeklyMeetingGoal}, and whether you're on pace.
- **Pick your top 5 accounts** from this week's buying signals, with the angle for each.
- **Draft emails and LinkedIn DMs** you can send right away.
- **Open a Slack Connect channel** with a prospect and post your kickoff message when they join.
- **Show what's working:** the best-replying sequences and what the top reps do differently.
- **Turn new releases** from #edp-announcements into plays.
- **Flag competitor news** you can use.

Try: *"Help me get to ${config.weeklyMeetingGoal} meetings this week."*`,
      };
  }
}

// ---------------------------------------------------------------------------
// Writers
// ---------------------------------------------------------------------------
type TopAccountsOut = { accounts: { id: string; name: string; currentStack: string[]; topSignal?: string; contacts: Account['contacts'] }[] };
type WorkingOut = { sequences: SequenceStat[]; repBenchmarks: RepBenchmark[] };
type CompetitorOut = { items: { competitor: string; headline: string; summary: string; salesAngle?: string }[] };

function statusText(s: LeadingIndicatorSnapshot) {
  const remainingDays = Math.max(1, 5 - ((new Date().getDay() + 6) % 7));
  const touchesNeeded = Math.ceil(s.gap / 0.2 / 0.45); // ~45% reply→meeting on signal-led outreach, ~20% reply rate
  const last = s.history?.at(-1)?.meetings;
  const avg = s.history?.length ? s.history.reduce((a, h) => a + h.meetings, 0) / s.history.length : undefined;
  return `**${s.held} held + ${s.scheduled} booked = ${s.projected} / ${s.goal} meetings** this week. You're **${s.pace.replace('-', ' ')}**${s.gap ? `, ${s.gap} short of goal` : ''}.

${s.gap ? `With about ${remainingDays} working day${remainingDays > 1 ? 's' : ''} left, you need to book **${s.gap} more**. If you reach out on fresh signals (around a 20% reply rate, and about half of replies turn into a meeting), that's **about ${touchesNeeded} targeted touches**. Aim for most of them today and tomorrow, since meetings booked this late usually land next week.` : 'You hit the goal. Keep booking for next week so Monday starts strong.'}

${avg !== undefined ? `**Trend:** your 4-week average is ${avg.toFixed(1)}; last week was ${last}. ` : ''}${s.otherIndicators ? `**Other indicators:** ${money(s.otherIndicators.pipelineGenerated)} pipeline generated, ${s.otherIndicators.newOpportunities} new opps, ${s.otherIndicators.outboundTouches} outbound touches at a ${pct(s.otherIndicators.replyRate)} reply rate.` : ''}

Your reply rate is the lever. The top reps are at 17–21% because they lead with a signal. **Want me to pull the 5 accounts with the strongest signals right now?**`;
}

function accountsText(out: TopAccountsOut) {
  const lines = out.accounts.map((a, i) => {
    const play = ACCOUNT_PLAYS[a.id];
    if (!play) return `**${i + 1}. ${a.name}.** ${a.topSignal ?? ''}`;
    return `**${i + 1}. ${a.name}**
- **Why now:** ${play.whyNow}
- **Angle:** ${play.angle}
- **Who:** ${play.persona}`;
  });
  return `Here are your 5 best bets this week, ranked by signal strength and freshness:

${lines.join('\n\n')}

I'd start with **${out.accounts[0].name}** and **${out.accounts[1].name}**. Both have signals less than 10 days old, which is when reply rates are highest. **Want me to draft the outreach for #1?**`;
}

function draftCalls(account: Account): ToolCall[] {
  const play = ACCOUNT_PLAYS[account.id];
  const c = account.contacts[play?.contactIndex ?? 0];
  const signal = account.signals[0]?.detail ?? 'recent activity';
  const email = play?.email ?? {
    subject: `quick idea for ${account.name.toLowerCase()}`,
    body: `Hi ${c.name.split(' ')[0]},\n\nNoticed ${signal.toLowerCase()}. Teams at that stage usually get the most out of preview deployments and a faster global edge.\n\nWorth 15 minutes to see if it applies to ${account.name}?\n\n${firstName()}`,
  };
  const angle = play?.angle ?? `Grounded in: ${signal}`;
  return [
    { toolName: 'presentDraft', input: { accountName: account.name, channel: 'email', to: { name: c.name, title: c.title, email: c.email }, subject: email.subject, body: email.body.replace('{{sender}}', firstName()), angle } },
    { toolName: 'presentDraft', input: { accountName: account.name, channel: 'linkedin', to: { name: c.name, title: c.title }, body: play?.linkedin ?? `Hi ${c.name.split(' ')[0]}, saw ${signal.toLowerCase()}. Happy to share how similar teams handled it. Worth a quick chat?`, angle } },
  ];
}

function draftFollowUp(account: Account) {
  const play = ACCOUNT_PLAYS[account.id];
  return `Both drafts open with the signal and end with one small ask. That pattern gets 21% replies in Jordan Park's top sequence, versus 3% for the generic intro.

**Send the email this morning and the LinkedIn note tomorrow.** Top reps space channels a day apart.
${play?.secondThread ? `\n**Multi-thread:** ${play.secondThread}\n` : ''}
Want me to **open a Slack Connect channel** with ${account.contacts[play?.contactIndex ?? 0].name.split(' ')[0]} so the conversation can move faster once they reply?`;
}

function workingText(w: WorkingOut) {
  const [top] = w.sequences;
  const generic = w.sequences.find((s) => /generic/i.test(s.name));
  const [best, second] = w.repBenchmarks;
  const median = w.repBenchmarks.find((b) => /median/i.test(b.repName));
  return `**What's working in PG right now**

**Sequences.** Every sequence that leads with a signal beats the generic ones. **${top.name}** gets ${pct(top.replyRate)} replies and ${pct(top.meetingRate)} meetings${generic ? `, while **${generic.name}** gets ${pct(generic.replyRate)}` : ''}. What the winners have in common: 3–4 steps, the signal in the first sentence, and a 15-minute ask.

**Top reps vs. the team median**
- **${best.repName}** averages ${best.meetingsLast4WeeksAvg} meetings/week on ${best.touchesPerWeek} touches. ${best.notableHabits.join('; ')}.
- **${second.repName}** averages ${second.meetingsLast4WeeksAvg}/week. ${second.notableHabits.join('; ')}.
${median ? `- **Median** is ${median.meetingsLast4WeeksAvg}/week: ${Math.round(median.channelMix.email * 100)}% email, ${median.notableHabits.join('; ').toLowerCase()}.` : ''}

**3 things to steal this week**
1. **Block 8–10am every day for prospecting**, like ${best.repName.split(' ')[0]}. Prospecting only on Fridays means signals go stale before you act.
2. **Reach out within 24 hours of a signal.** Your Nimbus usage spike and BrightPath funding are both live right now.
3. **Open a Slack Connect channel on the first reply, and multi-thread to 2 personas.** ${best.repName.split(' ')[0]} does ${pct(best.channelMix['slack-connect'])} of his touches in Slack; the median does ${median ? pct(median.channelMix['slack-connect']) : '2%'}.

Want me to run the "Usage spike → Enterprise in 24 hours" play on your book? It's built on ${top.name}.`;
}

function releasesText(r: { announcements: Announcement[] }) {
  const plays = r.announcements
    .filter((a) => RELEASE_PLAYS[a.id])
    .map((a) => {
      const p = RELEASE_PLAYS[a.id];
      return `**${p.play}**
- From #edp-announcements: "${a.text.split('. ')[0]}."
- **Hit:** ${p.accounts.join(', ')}
- **Opener:** "${p.opener}"`;
    });
  return `There were ${r.announcements.length} new posts in **#edp-announcements** in the last 2 weeks. Here's how each one maps to your book:

${plays.join('\n\n')}

The **Fluid compute** play for Nimbus is the strongest. Their timeouts are exactly the problem it solves, and the news gives you a natural reason to reach out. Want me to draft it?`;
}

function competitorText(c: CompetitorOut, top?: TopAccountsOut) {
  const accounts = top?.accounts ?? [];
  const items = c.items.map((n) => {
    const key = n.competitor.toLowerCase().split(' ')[0];
    const exposed = accounts.filter((a) => a.currentStack.some((s) => s.toLowerCase().includes(key))).map((a) => a.name);
    return `**${n.competitor}: ${n.headline}**
${n.summary}
- **Your accounts on it:** ${exposed.length ? exposed.join(', ') : 'none in your top accounts'}
- **How to use it:** ${n.salesAngle ?? '-'}`;
  });
  return `**Competitor watch** (last scanned 2h ago)

${items.join('\n\n')}

The **Cloudflare** news plus Quanta's 14 pricing-page visits this week is your hottest combination. Want the cost-model email for Priya?`;
}

function planText(s: LeadingIndicatorSnapshot, top: TopAccountsOut) {
  const t = top.accounts;
  const line = (a: TopAccountsOut['accounts'][number], i: number) =>
    `${i + 1}. **${a.name}**: ${ACCOUNT_PLAYS[a.id]?.action ?? `Signal-led email to ${a.contacts[0]?.name ?? 'the main contact'}.`}`;
  return `**Where you are:** ${s.projected} / ${s.goal}, **${s.pace.replace('-', ' ')}**. You need **${s.gap} more meetings**. Here's the plan to get there:

**Today (8–10am block)**

${t.slice(0, 3).map(line).join('\n')}

**Tomorrow**

${t.slice(3, 5).map((a, i) => line(a, i + 3)).join('\n')}
6. LinkedIn follow-ups to everyone from today, plus a **Slack Connect channel** for anyone who replies.

**Math:** 5 accounts × 2 personas × 2 channels = **about 20 targeted touches**. At the top reps' ~20% reply rate, that's about 4 replies, which gets you to ~${s.goal}.

Want me to start with the ${t[0].name} drafts?`;
}

async function accountBrief(account: Account) {
  const play = ACCOUNT_PLAYS[account.id];
  const { ranked } = await topAccounts(mockAccounts.length);
  const rank = ranked.findIndex((r) => r.account.id === account.id) + 1;
  const plays = mockPlays.filter((p) => !p.appliesToAllReplies && account.signals.some((s) => p.triggerSignals.includes(s.type)) && (!p.industries || p.industries.includes(account.industry)) && (!p.stackIncludes || account.currentStack.some((x) => p.stackIncludes!.some((y) => x.includes(y)))));
  const signals = account.signals.map((s) => `- ${s.detail}`).join('\n');
  const contacts = account.contacts.map((c) => `${c.name} (${c.title})`).join(', ');
  return `**${account.name}** is **#${rank}** in your book this week. ${account.segment[0].toUpperCase() + account.segment.slice(1)}, ${account.industry}, on ${account.currentStack.join(' + ')}.

**Signals**
${signals}

${play ? `**Why now:** ${play.whyNow}\n\n**Angle:** ${play.angle}\n\n**Who:** ${play.persona}` : `**Who:** ${contacts}. The signals are thin, so I'd watch this one rather than spend a touch this week.`}
${plays.length ? `\n**Plays that fit:** ${plays.map((p) => p.name).join('; ')}\n` : ''}
Want me to draft outreach for ${account.name}?`;
}

function peerText(userText: string) {
  const t = userText.toLowerCase();
  const all = [...new Set(mockPlays.flatMap((p) => p.usedBy))];
  const repName = mockBenchmarks.find((b) => t.includes(b.repName.split(' ')[0].toLowerCase()))?.repName
    ?? all.find((n) => t.includes(n.toLowerCase()) || t.includes(n.split(' ')[0].toLowerCase()));
  const bench = mockBenchmarks.find((b) => b.repName === repName);
  const theirPlays = mockPlays.filter((p) => repName && p.usedBy.includes(repName) && !p.appliesToAllReplies && p.triggerSignals.length > 0);
  const median = mockBenchmarks.find((b) => /median/i.test(b.repName))!;
  if (!repName) {
    const [a, b] = mockBenchmarks;
    return `**Top of the leaderboard (last 4 weeks)**
- **${a.repName}**: ${a.meetingsLast4WeeksAvg} meetings/week on ${a.touchesPerWeek} touches. ${a.notableHabits[0]}.
- **${b.repName}**: ${b.meetingsLast4WeeksAvg} meetings/week. ${b.notableHabits[0]}.
- **Team median**: ${median.meetingsLast4WeeksAvg} meetings/week.

You're at **6 this week**. The biggest gap is consistency: both top reps prospect in a fixed daily block instead of in bursts.

Want me to run the "Usage spike → Enterprise in 24 hours" play on your book?`;
  }
  const first = repName.split(' ')[0];
  const best = theirPlays.sort((x, y) => y.proof.meetings30d - x.proof.meetings30d)[0];
  return `**${repName}**${bench ? ` is averaging **${bench.meetingsLast4WeeksAvg} meetings a week** over the last 4 weeks on about ${bench.touchesPerWeek} touches, vs. a team median of ${median.meetingsLast4WeeksAvg}` : ` shows up in ${theirPlays.length} of the plays in the library`}.${/last week|this week|book|how many/.test(t) && bench ? ` The leaderboard tracks 4-week averages, not single weeks, so that's the cleanest comparison.` : ''}

${bench ? `**What ${first} does differently**\n${bench.notableHabits.map((h) => `- ${h}`).join('\n')}\n\n**${first}'s top plays:** ${bench.topPlays.join('; ')}.` : ''}
${best ? `\n**${first}'s best play in the library:** ${best.name}. ${best.proof.meetings30d} meetings in 30 days, ${pct(best.proof.replyRate)} reply.\n\nWant me to run the "${best.name}" play on your book?` : ''}`;
}

function extractPlayName(text: string) {
  const quoted = text.match(/["“]([^"”]+)["”]/);
  if (quoted) return quoted[1];
  return text.replace(/.*\brun (the |this )?/i, '').replace(/\s*play\b.*$/i, '').trim();
}

function fillTemplate(tpl: string, account: Account, vars: Record<string, string>) {
  const c = account.contacts[ACCOUNT_PLAYS[account.id]?.contactIndex ?? 0];
  const values: Record<string, string> = {
    first_name: c.name.split(' ')[0], company: account.name, sender: firstName(),
    metric: account.signals[0]?.detail ?? 'a spike in usage', round: 'raise', provider: 'your LLM provider',
    feature: 'your AI feature', competitor: account.currentStack[1] ?? 'your current provider', ...vars,
  };
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, k: string) => values[k] ?? '');
}

async function playDraftCalls(play: PlayWithMatches): Promise<ToolCall[]> {
  return play.matches.slice(0, 3).map(({ id }) => {
    const account = mockAccounts.find((a) => a.id === id)!;
    const ap = ACCOUNT_PLAYS[id];
    const c = account.contacts[ap?.contactIndex ?? 0];
    const own = PRIMARY_PLAY[id] === play.id && ap;
    const vars = TEMPLATE_VARS[id] ?? {};
    return {
      toolName: 'presentDraft',
      input: {
        accountName: account.name,
        channel: 'email',
        to: { name: c.name, title: c.title, email: c.email },
        subject: own ? ap.email.subject : fillTemplate(play.template.subject ?? 'quick idea', account, vars),
        body: own ? ap.email.body.replace('{{sender}}', firstName()) : fillTemplate(play.template.body, account, vars),
        angle: `Play: ${play.name}. Trigger: ${play.matches.find((m) => m.id === id)?.reason}`,
      },
    };
  });
}

function playsText(out: { plays: PlayWithMatches[] }) {
  const mine = out.plays.filter((p) => p.matches.length).sort((a, b) => b.proof.meetings30d - a.proof.meetings30d);
  const lines = mine.slice(0, 4).map((p) => `- **${p.name}**: ${p.proof.meetings30d} meetings across ${p.proof.teams} teams in 30 days, ${pct(p.proof.replyRate)} reply vs. ${pct(p.proof.baselineReplyRate)} baseline. **Fits:** ${p.matches.map((m) => m.name).join(', ')}.`);
  const fresh = out.plays.find((p) => p.status === 'new');
  return `**${mine.length} proven plays match accounts in your book right now:**

${lines.join('\n')}
${fresh ? `\n🆕 **New this week:** *${fresh.name}*. ${fresh.usedBy[0]} posted it in ${fresh.quote.where}: “${fresh.quote.text}”\n` : ''}
Say *"run the ${mine[0].name} play"* and I'll draft it for every matching account. You can also browse them all under **Plays** in the sidebar.`;
}

function runPlayText(play: PlayWithMatches) {
  const n = Math.min(3, play.matches.length);
  const rest = play.steps.slice(1).map((s) => `- **${s.day} · ${s.channel}:** ${s.action}`).join('\n');
  return `Ran **${play.name}** on ${n} account${n > 1 ? 's' : ''} in your book: ${play.matches.slice(0, 3).map((m) => m.name).join(', ')}. ${n > 1 ? 'The drafts above are' : 'The draft above is'} step 1, built on the template that got **${pct(play.proof.replyRate)} replies** for ${play.usedBy.slice(0, 2).join(' and ')} (vs. ${pct(play.proof.baselineReplyRate)} baseline).

**I've queued the rest of the play and will nudge you on each step:**
${rest}

**Why it works**, from ${play.quote.author} in ${play.quote.where}: “${play.quote.text}”

Want me to open a Slack Connect channel with ${play.matches[0].name} so replies land somewhere fast?`;
}

// ---------------------------------------------------------------------------
// Model plumbing
// ---------------------------------------------------------------------------
const DENIED = Symbol('denied');

function readPrompt(prompt: Msg[]) {
  let lastUser = -1;
  prompt.forEach((m, i) => { if (m.role === 'user') lastUser = i; });
  const userMsg = prompt[lastUser];
  const userText = typeof userMsg?.content === 'string'
    ? userMsg.content
    : (userMsg?.content ?? []).filter((p) => p.type === 'text').map((p) => p.text).join(' ');
  const results: Results = new Map();
  for (const m of prompt.slice(lastUser + 1)) {
    if (m.role !== 'tool' || typeof m.content === 'string') continue;
    for (const p of m.content) {
      if (p.type !== 'tool-result' || !p.toolName) continue;
      results.set(p.toolName, p.output?.type === 'execution-denied' ? DENIED : p.output?.value);
    }
  }
  return { userText, results, history: readHistory(prompt as never, lastUser) };
}

async function respond(prompt: Msg[]) {
  const { userText, results, history } = readPrompt(prompt);
  const rw = rewriteFollowUp(userText, history);
  if (rw.kind !== 'command') return decide(rw.kind, userText, results, history);
  return decide(classify(rw.text), rw.text, results, history);
}

function textChunks(text: string) {
  const tokens = text.match(/\S+\s*|\s+/g) ?? [text];
  const chunks: { type: 'text-delta'; id: string; delta: string }[] = [];
  for (let i = 0; i < tokens.length; i += 2) chunks.push({ type: 'text-delta', id: 't', delta: tokens.slice(i, i + 2).join('') });
  return chunks;
}

const callId = (i: number) => `call_${Date.now().toString(36)}_${i}`;

export function createDemoModel() {
  return new MockLanguageModelV4({
    provider: 'demo',
    modelId: 'leading-indicators-demo',
    doGenerate: async ({ prompt }) => {
      const decision = await respond(prompt as unknown as Msg[]);
      return 'calls' in decision
        ? {
            content: decision.calls.map((c, i) => ({ type: 'tool-call' as const, toolCallId: callId(i), toolName: c.toolName, input: JSON.stringify(c.input) })),
            finishReason: { unified: 'tool-calls' as const, raw: undefined },
            usage,
            warnings: [],
          }
        : { content: [{ type: 'text' as const, text: decision.text }], finishReason: { unified: 'stop' as const, raw: undefined }, usage, warnings: [] };
    },
    doStream: async ({ prompt }) => {
      const decision = await respond(prompt as unknown as Msg[]);
      const finish = (unified: 'stop' | 'tool-calls') => ({ type: 'finish' as const, finishReason: { unified, raw: undefined }, usage });

      type StreamPart = ReturnType<typeof finish> | { type: 'tool-call'; toolCallId: string; toolName: string; input: string } | { type: 'text-start' | 'text-end'; id: string } | { type: 'text-delta'; id: string; delta: string };
      const chunks: StreamPart[] = 'calls' in decision
        ? [
            ...decision.calls.map((c, i) => ({
              type: 'tool-call' as const,
              toolCallId: callId(i),
              toolName: c.toolName,
              input: JSON.stringify(c.input),
            })),
            finish('tool-calls'),
          ]
        : [{ type: 'text-start' as const, id: 't' }, ...textChunks(decision.text), { type: 'text-end' as const, id: 't' }, finish('stop')];

      return {
        stream: simulateReadableStream({
          chunks,
          initialDelayInMs: 'calls' in decision ? 450 : 250,
          chunkDelayInMs: 'calls' in decision ? 120 : 14,
        }),
      };
    },
  });
}

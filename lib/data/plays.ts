/**
 * Demo plays, shaped like the output of the play miner (lib/services/plays.ts).
 * In live mode these are produced by clustering wins found in Slack (#*-wins,
 * #competitive-intel, team channels), team meeting notes (Notion / Google Docs),
 * Salesforce opportunity attribution and Outreach sequence stats.
 * People and companies are fictional.
 */
import type { SignalType } from './types';

export type PlaySourceKind = 'slack' | 'notes' | 'salesforce' | 'outreach' | 'gong';

export interface PlaySource {
  kind: PlaySourceKind;
  label: string;
  detail: string;
  daysAgo: number;
}

export interface Play {
  id: string;
  name: string;
  category: 'Signal' | 'Competitive' | 'Product launch' | 'Motion';
  status?: 'new' | 'trending';
  summary: string;
  whenToRun: string;
  triggerSignals: SignalType[];
  stackIncludes?: string[];
  industries?: string[];
  appliesToAllReplies?: boolean;
  proof: {
    meetings30d: number;
    replyRate: number;
    baselineReplyRate: number;
    pipeline: number;
    teams: number;
    reps: number;
  };
  usedBy: string[];
  quote: { text: string; author: string; where: string };
  steps: { day: string; channel: string; action: string }[];
  template: { subject?: string; body: string };
  sources: PlaySource[];
}

export const SOURCE_STATS = {
  slackThreads: 342,
  meetingNotes: 18,
  salesforceActivities: 1240,
  outreachSequences: 96,
  updatedHoursAgo: 3,
};

export const mockPlays: Play[] = [
  {
    id: 'cloudflare-cost-model',
    name: 'Cloudflare pricing → side-by-side cost model',
    category: 'Competitive',
    status: 'new',
    summary: 'Offer a free cost comparison on the prospect\'s real traffic the same week Cloudflare\'s pricing changes land. A spreadsheet beats a pitch.',
    whenToRun: 'An account runs on Cloudflare Pages or Workers, especially if they also visited our pricing pages this week.',
    triggerSignals: ['competitor-on-stack', 'website-visits'],
    stackIncludes: ['Cloudflare'],
    proof: { meetings30d: 7, replyRate: 0.24, baselineReplyRate: 0.05, pipeline: 410_000, teams: 2, reps: 3 },
    usedBy: ['Riley Tran', 'Jordan Park', 'Mei Chen'],
    quote: { text: 'Sent 9 "want me to model your bill?" emails Monday, 4 replied by Wednesday. Nobody wants to be surprised by an invoice.', author: 'Riley Tran', where: '#commercial-wins' },
    steps: [
      { day: 'Day 1', channel: 'Email', action: 'Offer the cost model, tied to the pricing news. No call required.' },
      { day: 'Day 2', channel: 'LinkedIn', action: 'Short note to a second persona (frontend lead) on DX + preview deploys.' },
      { day: 'Day 4', channel: 'Slack Connect', action: 'On reply, open a channel and drop the model there.' },
      { day: 'Day 7', channel: 'Call', action: '15-min walkthrough of the numbers + a Lighthouse diff.' },
    ],
    template: {
      subject: 'your cloudflare bill next month',
      body: "Hi {{first_name}},\n\nWith Cloudflare's Workers & Pages pricing changes landing, a few teams on Pages asked us to model what the same traffic costs on Vercel. Some were surprised.\n\nHappy to run it on {{company}}'s actual traffic. Takes about 15 minutes to walk through. Worth a look?\n\n{{sender}}",
    },
    sources: [
      { kind: 'slack', label: '#commercial-wins', detail: 'Riley Tran: 4 replies from 9 emails', daysAgo: 2 },
      { kind: 'notes', label: 'Startups Greenfield team meeting', detail: '"Cloudflare pricing" came up as a top talk track', daysAgo: 2 },
      { kind: 'slack', label: '#competitive-intel', detail: 'Pricing change thread + cost-model template', daysAgo: 3 },
      { kind: 'salesforce', label: 'Salesforce', detail: '4 opps created, source = "Cloudflare pricing"', daysAgo: 1 },
    ],
  },
  {
    id: 'usage-spike-24h',
    name: 'Usage spike → Enterprise in 24 hours',
    category: 'Signal',
    status: 'trending',
    summary: 'When a Pro team starts hitting limits, reach out within a day with the exact errors they hit. Specific beats generic every time.',
    whenToRun: 'A Pro team grows usage sharply or hits function duration, bandwidth or seat limits.',
    triggerSignals: ['usage-spike'],
    proof: { meetings30d: 31, replyRate: 0.21, baselineReplyRate: 0.05, pipeline: 1_200_000, teams: 4, reps: 9 },
    usedBy: ['Jordan Park', 'Priya Natarajan', 'Leo Brandt', 'Mei Chen'],
    quote: { text: 'The trick is the number. "You hit 31 timeouts last week" gets a reply; "let\'s talk Enterprise" doesn\'t.', author: 'Jordan Park', where: 'Commercial team meeting notes' },
    steps: [
      { day: 'Day 1', channel: 'Email', action: 'Lead with the specific limit they hit and the fix (Fluid compute, higher limits).' },
      { day: 'Day 1', channel: 'LinkedIn', action: 'Connect with the eng manager who owns the platform.' },
      { day: 'Day 3', channel: 'Email', action: 'Send the list of affected functions. Useful even if they never buy.' },
      { day: 'Day 5', channel: 'Call', action: 'Bring an SE; loop in the CTO on SSO / security.' },
    ],
    template: {
      subject: '{{metric}} last week',
      body: "Hi {{first_name}},\n\nHeads up: {{company}} hit {{metric}} last week as usage grew. Great growth, but those are probably reaching users.\n\nI can show you exactly which functions are affected and how to fix them in 15 minutes. Does Thursday work?\n\n{{sender}}",
    },
    sources: [
      { kind: 'outreach', label: 'Outreach', detail: 'Sequence "Usage Spike → Enterprise Upgrade": 21% reply', daysAgo: 1 },
      { kind: 'salesforce', label: 'Salesforce', detail: '11 opps / $1.2M pipeline from usage-spike leads', daysAgo: 1 },
      { kind: 'notes', label: 'Commercial team meeting', detail: 'Jordan walked through his 24-hour rule', daysAgo: 6 },
      { kind: 'slack', label: '#commercial-wins', detail: '6 win posts mention "usage spike"', daysAgo: 4 },
    ],
  },
  {
    id: 'slack-connect-first-reply',
    name: 'Open Slack Connect on the first reply',
    category: 'Motion',
    status: 'trending',
    summary: 'The moment a prospect replies, move the conversation into a shared Slack channel. Threads move faster, and it multi-threads itself as they add teammates.',
    whenToRun: 'Any positive reply from a prospect, on any play.',
    triggerSignals: [],
    appliesToAllReplies: true,
    proof: { meetings30d: 44, replyRate: 0.62, baselineReplyRate: 0.3, pipeline: 2_100_000, teams: 5, reps: 14 },
    usedBy: ['Jordan Park', 'Casey Monroe', 'Ana Silva', 'Leo Brandt'],
    quote: { text: 'Once they\'re in a channel, they bring their team in. I went from 1 contact to 4 at Pinecrest in a week.', author: 'Ana Silva', where: '#enterprise-west' },
    steps: [
      { day: 'On reply', channel: 'Slack Connect', action: 'Create the channel and invite the replier (one click in Coach).' },
      { day: 'On join', channel: 'Slack', action: 'Kickoff posts as you, with one specific question.' },
      { day: '+2 days', channel: 'Slack', action: 'Share one useful asset (benchmark, cost model, architecture).' },
    ],
    template: { body: "Hey {{prospect}} 👋 thanks for jumping in! Figured this is faster than email. Quick q so I can tailor what I send: {{question}}" },
    sources: [
      { kind: 'salesforce', label: 'Salesforce', detail: 'Opps with a Slack Connect channel close 2.1x more often', daysAgo: 1 },
      { kind: 'slack', label: '#enterprise-west', detail: 'Ana Silva: 1 → 4 contacts at Pinecrest', daysAgo: 5 },
      { kind: 'notes', label: 'GTM all-hands notes', detail: 'Called out as a top habit of 12+ meeting reps', daysAgo: 9 },
    ],
  },
  {
    id: 'series-b-blitz',
    name: 'Funded-startup blitz (7-day window)',
    category: 'Signal',
    summary: 'Startups re-platform in the 90 days after a raise. Congratulate them within a week and offer to help them scale without infra hires.',
    whenToRun: 'A Series A–C announcement in the last 14 days, or fast team growth on a Vercel team.',
    triggerSignals: ['funding', 'free-tier-team-growth'],
    proof: { meetings30d: 18, replyRate: 0.17, baselineReplyRate: 0.05, pipeline: 640_000, teams: 2, reps: 6 },
    usedBy: ['Casey Monroe', 'Mei Chen', 'Sam Ortiz'],
    quote: { text: 'Under a week from the announcement or don\'t bother. After that their inbox is full of VCs and recruiters.', author: 'Casey Monroe', where: 'Startups team meeting notes' },
    steps: [
      { day: 'Day 1', channel: 'LinkedIn', action: 'Congratulate the founder or CTO (voice note works well).' },
      { day: 'Day 2', channel: 'Email', action: '3-sentence email: congrats, the scaling problem, one 15-min ask.' },
      { day: 'Day 5', channel: 'Email', action: 'Intro from a Vercel exec sponsor, founder to founder.' },
    ],
    template: {
      subject: 'congrats on the {{round}}',
      body: "Hi {{first_name}},\n\nCongrats on the {{round}}. The next 12 months usually means 3x the team on the same infra.\n\nHappy to share how a few similar teams kept deploys fast and costs flat while they scaled. 15 minutes this week?\n\n{{sender}}",
    },
    sources: [
      { kind: 'outreach', label: 'Outreach', detail: 'Sequence "Funded Startup Blitz": 17% reply', daysAgo: 1 },
      { kind: 'notes', label: 'Startups team meeting', detail: 'Casey\'s "7-day rule" added to the team playbook', daysAgo: 8 },
      { kind: 'salesforce', label: 'Salesforce', detail: '7 opps from funding-triggered outreach', daysAgo: 2 },
    ],
  },
  {
    id: 'ai-gateway-direct-llm',
    name: 'AI Gateway for teams calling LLMs directly',
    category: 'Product launch',
    status: 'trending',
    summary: 'Teams shipping AI features straight against one provider have no failover or spend controls. Lead with the outage risk, then the budgets launch.',
    whenToRun: 'The account is shipping an AI feature and calls OpenAI, Anthropic or another provider directly.',
    triggerSignals: ['tech-change'],
    proof: { meetings30d: 15, replyRate: 0.19, baselineReplyRate: 0.05, pipeline: 520_000, teams: 3, reps: 5 },
    usedBy: ['Jordan Park', 'Hiro Tanaka', 'Priya Natarajan'],
    quote: { text: 'Asking "what happens to your tutor when OpenAI has an outage?" lands every time. The budgets launch closed it.', author: 'Hiro Tanaka', where: '#ai-sales' },
    steps: [
      { day: 'Day 1', channel: 'Email', action: 'Outage risk + spend control, with a one-line code change.' },
      { day: 'Day 3', channel: 'LinkedIn', action: 'Offer the AI engineer a hands-on AI SDK working session.' },
      { day: 'Day 6', channel: 'Email', action: 'Share an AI Gateway dashboard screenshot from a similar team.' },
    ],
    template: {
      subject: 'when {{provider}} goes down',
      body: "Hi {{first_name}},\n\nQuick one: what happens to {{feature}} when {{provider}} has an outage?\n\nAI Gateway adds automatic failover and per-team budgets with a one-line change. Want me to show you on your setup?\n\n{{sender}}",
    },
    sources: [
      { kind: 'slack', label: '#edp-announcements', detail: 'AI Gateway budgets + failover launch', daysAgo: 3 },
      { kind: 'slack', label: '#ai-sales', detail: 'Hiro Tanaka: the "outage question" talk track', daysAgo: 4 },
      { kind: 'gong', label: 'Call recordings', detail: '"failover" mentioned in 12 discovery calls this month', daysAgo: 2 },
      { kind: 'outreach', label: 'Outreach', detail: 'Sequence "AI Builders": 19% reply', daysAgo: 1 },
    ],
  },
  {
    id: 'renewal-timed-displacement',
    name: 'Renewal-timed Netlify / Gatsby displacement',
    category: 'Competitive',
    summary: 'Work backward from the competitor\'s renewal date. Ninety days out, offer a fixed 2-week migration backed by migration credits.',
    whenToRun: 'A competitor renewal is 60–120 days out, or the account runs a framework in maintenance mode.',
    triggerSignals: ['renewal-window'],
    proof: { meetings30d: 9, replyRate: 0.14, baselineReplyRate: 0.04, pipeline: 880_000, teams: 2, reps: 4 },
    usedBy: ['Riley Tran', 'Ana Silva'],
    quote: { text: 'Don\'t pitch at 30 days, it\'s too late. At 90 days they still have time to say yes.', author: 'Ana Silva', where: 'Enterprise West team meeting notes' },
    steps: [
      { day: 'T-95', channel: 'Email', action: 'Migration playbook + credits offer, tied to the renewal date.' },
      { day: 'T-90', channel: 'Call', action: 'Map the migration plan against their renewal timeline.' },
      { day: 'T-75', channel: 'Slack Connect', action: 'Scoped proof of concept on one site.' },
    ],
    template: {
      subject: 'before your {{competitor}} renewal',
      body: "Hi {{first_name}},\n\nWith your {{competitor}} renewal coming up, we have a 2-week migration playbook that keeps your CMS as is, and this quarter it comes with migration credits.\n\nWorth 15 minutes to map it against your renewal date?\n\n{{sender}}",
    },
    sources: [
      { kind: 'notes', label: 'Enterprise West team meeting', detail: 'Ana\'s "T-90" rule', daysAgo: 7 },
      { kind: 'slack', label: '#edp-announcements', detail: 'Migration credits for Netlify / Gatsby', daysAgo: 8 },
      { kind: 'salesforce', label: 'Salesforce', detail: '3 displacement wins last quarter, avg. 41 days to close', daysAgo: 3 },
    ],
  },
  {
    id: 'new-exec-90-day',
    name: 'New exec, 90-day quick win',
    category: 'Signal',
    summary: 'New digital leaders want a visible win fast. Offer one high-traffic journey on Next.js in front of their existing CMS, with no re-platform.',
    whenToRun: 'A new VP / SVP of Digital, Engineering or Product in the last 60 days.',
    triggerSignals: ['new-exec'],
    proof: { meetings30d: 6, replyRate: 0.16, baselineReplyRate: 0.04, pipeline: 950_000, teams: 2, reps: 3 },
    usedBy: ['Ana Silva', 'Marcus Webb'],
    quote: { text: 'New execs reply to "your first 90 days", not "our platform".', author: 'Marcus Webb', where: '#enterprise-east' },
    steps: [
      { day: 'Day 1', channel: 'LinkedIn', action: 'Congrats + a specific 90-day idea.' },
      { day: 'Day 3', channel: 'Email', action: 'One journey, one metric, no rip-and-replace.' },
      { day: 'Day 8', channel: 'Email', action: 'Exec sponsor intro.' },
    ],
    template: {
      subject: 'a 90-day win at {{company}}',
      body: "Hi {{first_name}},\n\nCongrats on the new role. The pattern we see work for new digital leaders: put a Next.js front end in front of your existing content, ship one high-traffic journey, and measure the lift.\n\nOpen to a short call?\n\n{{sender}}",
    },
    sources: [
      { kind: 'slack', label: '#enterprise-east', detail: 'Marcus Webb: 3 meetings from new-exec outreach', daysAgo: 6 },
      { kind: 'salesforce', label: 'Salesforce', detail: '2 opps where the champion was a new exec', daysAgo: 4 },
    ],
  },
  {
    id: 'security-led-fsi',
    name: 'Security-led entry for regulated industries',
    category: 'Product launch',
    summary: 'For banks and insurers, lead with WAF, bot protection, SSO and zero data retention for AI, before talking about performance.',
    whenToRun: 'A financial services or insurance account with security intent or a new web platform role.',
    triggerSignals: ['intent', 'hiring-frontend'],
    industries: ['Financial Services', 'Insurance'],
    proof: { meetings30d: 8, replyRate: 0.13, baselineReplyRate: 0.03, pipeline: 1_400_000, teams: 2, reps: 4 },
    usedBy: ['Marcus Webb', 'Priya Natarajan'],
    quote: { text: 'FSI buyers open the security email. BotID being on every plan gave me a reason to reach out to all of them again.', author: 'Priya Natarajan', where: '#fsi-pod' },
    steps: [
      { day: 'Day 1', channel: 'Email', action: 'Security reference architecture, offered before the platform hire starts.' },
      { day: 'Day 2', channel: 'LinkedIn', action: 'Technical note to the web engineering director.' },
      { day: 'Day 6', channel: 'Call', action: 'Architecture session with an SE + security specialist.' },
    ],
    template: {
      subject: 'secure next.js at {{company}}',
      body: "Hi {{first_name}},\n\nFinancial services teams we work with usually care about three things first: WAF and bot protection out of the box, SSO and audit logs, and keeping customer data out of AI providers' retention.\n\nWould a 20-minute architecture session be useful?\n\n{{sender}}",
    },
    sources: [
      { kind: 'slack', label: '#edp-announcements', detail: 'Firewall managed rules + BotID on all plans', daysAgo: 6 },
      { kind: 'slack', label: '#fsi-pod', detail: 'Priya Natarajan: security-first talk track', daysAgo: 5 },
      { kind: 'gong', label: 'Call recordings', detail: '"bot traffic" raised in 7 FSI calls', daysAgo: 3 },
    ],
  },
  {
    id: 'event-follow-up-2h',
    name: 'Event follow-up within 2 hours',
    category: 'Motion',
    summary: 'After a booth scan or workshop, follow up the same afternoon with the one thing they asked about. Next-day follow-ups convert at half the rate.',
    whenToRun: 'An account from your book attended a Vercel event, workshop or webinar.',
    triggerSignals: [],
    proof: { meetings30d: 12, replyRate: 0.28, baselineReplyRate: 0.11, pipeline: 390_000, teams: 3, reps: 7 },
    usedBy: ['Leo Brandt', 'Ana Silva', 'Sam Ortiz'],
    quote: { text: 'I write the follow-up on my phone before I leave the venue. By the next morning they have forgotten the conversation.', author: 'Leo Brandt', where: '#field-events' },
    steps: [
      { day: '+2 hours', channel: 'Email', action: 'Reference the exact question they asked and attach one relevant asset.' },
      { day: '+1 day', channel: 'LinkedIn', action: 'Connect with a short note about the session.' },
      { day: '+3 days', channel: 'Email', action: 'Offer a 15-minute follow-up with an SE.' },
    ],
    template: { subject: 'from {{event}} today', body: "Hi {{first_name}},\n\nGreat chatting at {{event}} today. You asked about {{topic}}, so here's the doc I mentioned.\n\nWant to do 15 minutes next week to go deeper?\n\n{{sender}}" },
    sources: [
      { kind: 'salesforce', label: 'Salesforce', detail: 'Same-day follow-ups convert 2.1x vs. next-day', daysAgo: 4 },
      { kind: 'slack', label: '#field-events', detail: 'Leo Brandt: 5 meetings from Next.js Conf follow-ups', daysAgo: 12 },
    ],
  },
  {
    id: 'aws-marketplace-cosell',
    name: 'AWS Marketplace co-sell for committed spend',
    category: 'Motion',
    summary: 'Enterprises with AWS commits can buy Vercel through AWS Marketplace and burn down committed spend. It removes the budget objection entirely.',
    whenToRun: 'An enterprise account has a large AWS commitment and pushes back on new budget.',
    triggerSignals: [],
    proof: { meetings30d: 5, replyRate: 0.18, baselineReplyRate: 0.04, pipeline: 1_700_000, teams: 2, reps: 3 },
    usedBy: ['Marcus Webb', 'Priya Natarajan'],
    quote: { text: '"Can we buy it through AWS?" turned a no-budget conversation into a signed order form in three weeks.', author: 'Marcus Webb', where: 'Enterprise East team meeting notes' },
    steps: [
      { day: 'Day 1', channel: 'Email', action: 'Ask procurement whether they burn down an AWS commit.' },
      { day: 'Day 3', channel: 'Call', action: 'Bring in the AWS partner manager for a joint call.' },
    ],
    template: { subject: 'using your aws commit', body: "Hi {{first_name}},\n\nIf {{company}} has an AWS commitment, you can buy Vercel through AWS Marketplace and count it toward that spend, with no new budget line.\n\nWorth a quick call with our AWS partner team?\n\n{{sender}}" },
    sources: [
      { kind: 'notes', label: 'Enterprise East team meeting', detail: 'Marcus: Marketplace unblocked 2 deals', daysAgo: 10 },
      { kind: 'salesforce', label: 'Salesforce', detail: '3 closed-won via AWS Marketplace this quarter', daysAgo: 6 },
    ],
  },
];

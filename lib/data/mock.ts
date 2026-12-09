/**
 * Seeded demo data. Every adapter falls back to this when its integration
 * isn't configured, so the whole agent can be demoed end-to-end on day one.
 * Dates are generated relative to "now" so the demo always looks current.
 */
import type {
  Account,
  Announcement,
  CompetitorNewsItem,
  Meeting,
  RepBenchmark,
  SequenceStat,
} from './types';
import { startOfWeek } from '../time';

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

export function mockMeetings(now = new Date()): Meeting[] {
  const monday = startOfWeek(now);
  const at = (dayOffset: number, hour: number) => {
    const d = new Date(monday);
    d.setDate(d.getDate() + dayOffset);
    d.setHours(hour, 0, 0, 0);
    return d.toISOString();
  };
  const status = (iso: string): Meeting['status'] => (new Date(iso) < now ? 'held' : 'scheduled');
  const rows: Omit<Meeting, 'status'>[] = [
    { id: 'm1', title: 'Northwind Retail <> Vercel | Discovery', start: at(0, 10), accountName: 'Northwind Retail', externalAttendees: ['cto@northwind.example'], source: 'mock' },
    { id: 'm2', title: 'Lumen Health - Next.js perf review', start: at(0, 14), accountName: 'Lumen Health', externalAttendees: ['eng@lumen.example'], source: 'mock' },
    { id: 'm3', title: 'Acme Fintech intro', start: at(1, 11), accountName: 'Acme Fintech', externalAttendees: ['vp-eng@acmefin.example'], source: 'mock' },
    { id: 'm4', title: 'Orbit Media - AI SDK workshop', start: at(2, 13), accountName: 'Orbit Media', externalAttendees: ['lead@orbit.example', 'pm@orbit.example'], source: 'mock' },
    { id: 'm5', title: 'Pinecrest Travel follow-up', start: at(3, 15), accountName: 'Pinecrest Travel', externalAttendees: ['dir-eng@pinecrest.example'], source: 'mock' },
    { id: 'm6', title: 'Helix Games - Tech validation', start: at(4, 10), accountName: 'Helix Games', externalAttendees: ['cto@helix.example'], source: 'mock' },
  ];
  return rows.map((r) => ({ ...r, status: status(r.start) }));
}

export const mockAccounts: Account[] = [
  {
    id: 'acc_quanta', name: 'Quanta Commerce', domain: 'quanta.example', segment: 'commercial', industry: 'E-commerce',
    currentStack: ['Next.js', 'Cloudflare Pages', 'Shopify Hydrogen'], owner: 'rep@vercel.com', lastTouch: daysAgo(41),
    contacts: [
      { name: 'Priya Shah', title: 'VP Engineering', email: 'priya@quanta.example', persona: 'vp-eng' },
      { name: 'Dan Ortiz', title: 'Head of Frontend', email: 'dan@quanta.example', persona: 'frontend-lead' },
    ],
    signals: [
      { type: 'competitor-on-stack', detail: 'Hosting on Cloudflare Pages; Cloudflare announced Workers/Pages price changes', observedAt: daysAgo(3), strength: 0.8, source: 'mock' },
      { type: 'website-visits', detail: '14 visits to /pricing and /enterprise from quanta.example in 7d', observedAt: daysAgo(1), strength: 0.9, source: 'mock' },
      { type: 'hiring-frontend', detail: '3 open Senior Frontend (Next.js) roles', observedAt: daysAgo(6), strength: 0.6, source: 'mock' },
    ],
  },
  {
    id: 'acc_brightpath', name: 'BrightPath Learning', domain: 'brightpath.example', segment: 'startup', industry: 'EdTech',
    currentStack: ['Next.js', 'AWS Amplify', 'OpenAI'], owner: 'rep@vercel.com', lastTouch: daysAgo(90),
    contacts: [
      { name: 'Marcus Lee', title: 'Co-founder & CTO', email: 'marcus@brightpath.example', persona: 'cto' },
    ],
    signals: [
      { type: 'funding', detail: 'Raised $28M Series B (lead: Index Ventures) 9 days ago', observedAt: daysAgo(9), strength: 0.9, source: 'mock' },
      { type: 'tech-change', detail: 'Started shipping an AI tutor; using OpenAI directly with no gateway/observability', observedAt: daysAgo(12), strength: 0.7, source: 'mock' },
      { type: 'free-tier-team-growth', detail: 'Hobby/Pro team grew from 4 to 17 members in 30d', observedAt: daysAgo(2), strength: 0.85, source: 'mock' },
    ],
  },
  {
    id: 'acc_ridgeline', name: 'Ridgeline Insurance', domain: 'ridgeline.example', segment: 'enterprise', industry: 'Insurance',
    currentStack: ['Adobe AEM', 'Akamai', 'React'], owner: 'rep@vercel.com', lastTouch: daysAgo(20),
    contacts: [
      { name: 'Helen Brooks', title: 'SVP Digital', email: 'hbrooks@ridgeline.example', persona: 'head-of-product' },
      { name: 'Tom Nguyen', title: 'Director, Web Platform', email: 'tnguyen@ridgeline.example', persona: 'eng-manager' },
    ],
    signals: [
      { type: 'new-exec', detail: 'New SVP Digital (ex-Nike digital) joined 30 days ago', observedAt: daysAgo(30), strength: 0.75, source: 'mock' },
      { type: 'intent', detail: 'Bombora intent surge: "headless CMS", "composable architecture"', observedAt: daysAgo(4), strength: 0.7, source: 'mock' },
    ],
  },
  {
    id: 'acc_nimbus', name: 'Nimbus Analytics', domain: 'nimbus.example', segment: 'commercial', industry: 'SaaS',
    currentStack: ['Next.js', 'Vercel (Pro)', 'Supabase'], owner: 'rep@vercel.com', lastTouch: daysAgo(15), openOpportunity: false,
    contacts: [
      { name: 'Sara Kim', title: 'Engineering Manager', email: 'sara@nimbus.example', persona: 'eng-manager' },
    ],
    signals: [
      { type: 'usage-spike', detail: 'Pro usage +240% MoM; hit function duration limits 31 times last week', observedAt: daysAgo(2), strength: 0.95, source: 'mock' },
      { type: 'docs-visits', detail: 'Read Fluid Compute + Enterprise SSO docs 9 times', observedAt: daysAgo(3), strength: 0.6, source: 'mock' },
    ],
  },
  {
    id: 'acc_tidal', name: 'Tidal Media Group', domain: 'tidal.example', segment: 'enterprise', industry: 'Media',
    currentStack: ['Gatsby', 'Netlify', 'Contentful'], owner: 'rep@vercel.com', lastTouch: daysAgo(60),
    contacts: [
      { name: 'Ivan Petrov', title: 'CTO', email: 'ivan@tidal.example', persona: 'cto' },
      { name: 'Ana Ruiz', title: 'Head of Product, Web', email: 'ana@tidal.example', persona: 'head-of-product' },
    ],
    signals: [
      { type: 'competitor-on-stack', detail: 'On Netlify + Gatsby (Gatsby effectively in maintenance mode)', observedAt: daysAgo(10), strength: 0.7, source: 'mock' },
      { type: 'renewal-window', detail: 'Netlify contract renews in ~95 days (per last call notes)', observedAt: daysAgo(60), strength: 0.8, source: 'mock' },
    ],
  },
  {
    id: 'acc_forge', name: 'Forge Robotics', domain: 'forge.example', segment: 'startup', industry: 'Hardware',
    currentStack: ['Vite', 'Render'], owner: 'rep@vercel.com', lastTouch: daysAgo(5),
    contacts: [{ name: 'Leo Grant', title: 'Founder', email: 'leo@forge.example', persona: 'founder' }],
    signals: [
      { type: 'website-visits', detail: '2 visits to homepage', observedAt: daysAgo(8), strength: 0.2, source: 'mock' },
    ],
  },
  {
    id: 'acc_meridian', name: 'Meridian Bank', domain: 'meridian.example', segment: 'enterprise', industry: 'Financial Services',
    currentStack: ['Angular', 'Azure Front Door'], owner: 'rep@vercel.com', lastTouch: daysAgo(120),
    contacts: [{ name: 'Grace Okafor', title: 'VP, Digital Channels', email: 'gokafor@meridian.example', persona: 'head-of-product' }],
    signals: [
      { type: 'hiring-frontend', detail: 'Hiring "Next.js Platform Lead" - first Next.js role ever posted', observedAt: daysAgo(5), strength: 0.8, source: 'mock' },
      { type: 'intent', detail: 'Intent on "Web Application Firewall", "bot protection"', observedAt: daysAgo(7), strength: 0.55, source: 'mock' },
    ],
  },
];

export const mockSequences: SequenceStat[] = [
  { id: 'seq1', name: 'Usage-Spike → Enterprise Upgrade (3-step)', owner: 'Jordan P.', persona: 'eng-manager', stepsCount: 3, prospectsContacted: 140, replyRate: 0.21, meetingRate: 0.09, sampleOpener: 'Noticed your team hit function duration limits 30+ times last week — want me to show you what that looks like on Fluid compute?' },
  { id: 'seq2', name: 'Funded Startup Blitz', owner: 'Casey M.', persona: 'founder', stepsCount: 4, prospectsContacted: 210, replyRate: 0.17, meetingRate: 0.07, sampleOpener: 'Congrats on the Series B. The next 12 months usually means 3x the team on the same infra — here is how 3 similar startups kept deploys under 2 min.' },
  { id: 'seq3', name: 'Competitor Displacement — Netlify/Gatsby', owner: 'Riley T.', persona: 'cto', stepsCount: 5, prospectsContacted: 95, replyRate: 0.14, meetingRate: 0.06, sampleOpener: 'Gatsby is in maintenance mode — we have a 2-week migration playbook to Next.js on Vercel that keeps your Contentful setup intact.' },
  { id: 'seq4', name: 'Generic Enterprise Intro', owner: 'Team', persona: 'other', stepsCount: 6, prospectsContacted: 800, replyRate: 0.03, meetingRate: 0.008, sampleOpener: 'Vercel is the AI Cloud — I would love 15 minutes to introduce our platform.' },
  { id: 'seq5', name: 'AI App Builders — AI Gateway/AI SDK', owner: 'Jordan P.', persona: 'cto', stepsCount: 3, prospectsContacted: 120, replyRate: 0.19, meetingRate: 0.08, sampleOpener: 'You are calling OpenAI directly — AI Gateway gives you failover, spend controls, and observability with a one-line change.' },
];

export const mockBenchmarks: RepBenchmark[] = [
  {
    repName: 'Jordan P.', meetingsLast4WeeksAvg: 14.5, touchesPerWeek: 180,
    channelMix: { email: 0.45, linkedin: 0.2, phone: 0.15, 'slack-connect': 0.15, event: 0.05 },
    topPlays: ['Usage-spike outreach within 24h of signal', 'AI Gateway displacement for teams calling LLMs directly'],
    notableHabits: ['Blocks 8-10am daily for prospecting', 'Opens a Slack Connect channel on every first reply', 'Multi-threads: always 2+ personas per account'],
  },
  {
    repName: 'Casey M.', meetingsLast4WeeksAvg: 12.0, touchesPerWeek: 150,
    channelMix: { email: 0.5, linkedin: 0.3, phone: 0.1, 'slack-connect': 0.05, event: 0.05 },
    topPlays: ['Funding-event blitz within 7 days of announcement', 'Founder-to-founder intros via Vercel exec sponsor'],
    notableHabits: ['Sends LinkedIn voice notes', 'Uses a 3-sentence email max', 'Asks for a 15-min meeting, never 30'],
  },
  {
    repName: 'Team median', meetingsLast4WeeksAvg: 7.0, touchesPerWeek: 90,
    channelMix: { email: 0.75, linkedin: 0.15, phone: 0.05, 'slack-connect': 0.02, event: 0.03 },
    topPlays: ['Generic enterprise intro sequence'],
    notableHabits: ['Single-threaded to one contact', 'Prospecting done ad hoc on Fridays'],
  },
];

export const mockAnnouncements: Announcement[] = [
  { id: 'a1', postedAt: daysAgo(1), author: 'Product Marketing', source: 'mock', text: ':rocket: GA today: Fluid compute is now the default for all new projects. Up to 85% lower compute cost for I/O-bound workloads like AI inference and API calls. Customer proof: Company X cut function spend 60%.' },
  { id: 'a2', postedAt: daysAgo(3), author: 'AI Team', source: 'mock', text: 'AI Gateway now supports per-team budgets, automatic provider failover, and zero data retention routing. Great for regulated industries.' },
  { id: 'a3', postedAt: daysAgo(6), author: 'Security', source: 'mock', text: 'Vercel Firewall: new managed bot protection ruleset + BotID now available on all plans. Enterprise gets custom rules + rate limiting at no extra cost.' },
  { id: 'a4', postedAt: daysAgo(8), author: 'Enablement', source: 'mock', text: 'New migration offer: Netlify/Gatsby → Vercel credits up to $25k for qualified enterprise migrations this quarter.' },
];

export const mockCompetitorNews: CompetitorNewsItem[] = [
  { competitor: 'Cloudflare', headline: 'Cloudflare updates Workers & Pages pricing', summary: 'Changes to request-based pricing and included usage on paid plans; some high-traffic Pages customers will see higher bills.', publishedAt: daysAgo(3), source: 'mock' },
  { competitor: 'Netlify', headline: 'Netlify sunsets legacy build image', summary: 'Customers on legacy build images must migrate; Gatsby-based sites flagged as needing updates.', publishedAt: daysAgo(10), source: 'mock' },
  { competitor: 'AWS Amplify', headline: 'Amplify Hosting adds Next.js 15 support (partial)', summary: 'Still lacks full support for some App Router features; PPR not supported.', publishedAt: daysAgo(14), source: 'mock' },
];

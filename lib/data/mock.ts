/**
 * Seeded demo data, shaped exactly like what the live adapters return.
 * Every adapter falls back to this when its integration isn't configured.
 * Dates are generated relative to "now" so the demo always looks current.
 * Companies and people are fictional.
 */
import type {
  Account,
  Announcement,
  CompetitorNewsItem,
  BookedMeeting,
  Meeting,
  RepBenchmark,
  SequenceStat,
  Sqo,
} from './types';
import { atWeekday, startOfWeek } from '../time';

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
const hoursAgo = (n: number) => new Date(Date.now() - n * 3_600_000).toISOString();

const at = (now: Date, day: number, hour: number, minute = 0) => atWeekday(now, day, hour, minute).toISOString();
const meetingStatus = (iso: string, now: Date): Meeting['status'] => (new Date(iso) < now ? 'held' : 'scheduled');

/** First meetings on this week's calendar (plan: 9.2 held a week). */
export function mockMeetings(now = new Date()): Meeting[] {
  const rows: Omit<Meeting, 'status'>[] = [
    { id: 'm1', title: 'Northwind Retail <> Vercel | Discovery', start: at(now, 0, 10), accountName: 'Northwind Retail', externalAttendees: ['k.osei@northwindretail.com', 'b.chen@northwindretail.com'], source: 'google-calendar' },
    { id: 'm2', title: 'Lumen Health | Intro', start: at(now, 0, 14, 30), accountName: 'Lumen Health', externalAttendees: ['jfarrell@lumenhealth.io'], source: 'google-calendar' },
    { id: 'm3', title: 'Saltbox Studio / Vercel intro', start: at(now, 0, 16), accountName: 'Saltbox Studio', externalAttendees: ['founders@saltbox.studio'], source: 'google-calendar' },
    { id: 'm4', title: 'Acme Fintech / Vercel intro', start: at(now, 1, 11), accountName: 'Acme Fintech', externalAttendees: ['m.diaz@acmefintech.com'], source: 'google-calendar' },
    { id: 'm5', title: 'Driftwood Labs | Discovery', start: at(now, 1, 15), accountName: 'Driftwood Labs', externalAttendees: ['eli@driftwoodlabs.dev', 'ops@driftwoodlabs.dev'], source: 'google-calendar' },
    { id: 'm6', title: 'Orbit Media | Discovery', start: at(now, 2, 9, 30), accountName: 'Orbit Media', externalAttendees: ['sam.w@orbitmedia.co', 'r.patel@orbitmedia.co'], source: 'google-calendar' },
    { id: 'm7', title: 'Kestrel AI <> Vercel | Discovery', start: at(now, 2, 11, 30), accountName: 'Kestrel AI', externalAttendees: ['nina@kestrel.ai'], source: 'google-calendar' },
    { id: 'm8', title: 'Parallax Health | Intro', start: at(now, 3, 10, 30), accountName: 'Parallax Health', externalAttendees: ['cto@parallaxhealth.com'], source: 'google-calendar' },
    { id: 'm9', title: 'Helix Games | Discovery', start: at(now, 4, 10), accountName: 'Helix Games', externalAttendees: ['cto@helixgames.gg'], source: 'google-calendar' },
  ];
  return rows.map((r) => ({ ...r, kind: 'first' as const, status: meetingStatus(r.start, now) }));
}

/** Follow-ups and customer meetings. With first meetings, ~23 a week. */
export function mockOtherMeetings(now = new Date()): Meeting[] {
  const rows: [number, number, number, string, Meeting['kind']][] = [
    [0, 9, 0, 'Pinecrest Travel | Technical validation', 'follow-up'],
    [0, 11, 30, 'Tessera Bank | Weekly sync', 'customer'],
    [0, 13, 0, 'Lumen Health | Scoping', 'follow-up'],
    [1, 9, 30, 'Helix Games | Architecture review', 'follow-up'],
    [1, 13, 30, 'Copperleaf Data | Demo', 'follow-up'],
    [1, 16, 30, 'Northwind Retail | Pricing', 'follow-up'],
    [2, 10, 30, 'Acme Fintech | Security review', 'follow-up'],
    [2, 13, 0, 'Fernway | QBR', 'customer'],
    [2, 15, 30, 'Pinecrest Travel | Proposal', 'follow-up'],
    [3, 9, 0, 'Orbit Media | AI SDK working session', 'follow-up'],
    [3, 13, 30, 'Driftwood Labs | Technical deep-dive', 'follow-up'],
    [3, 16, 0, 'Wren Analytics | Pricing follow-up', 'follow-up'],
    [4, 11, 30, 'Halden Supply | Onboarding check-in', 'customer'],
  ];
  return rows.map(([d, h, m, title, kind], i) => {
    const start = at(now, d, h, m);
    return { id: `o${i + 1}`, title, start, accountName: title.split(' | ')[0], externalAttendees: [], source: 'google-calendar', kind, status: meetingStatus(start, now) };
  });
}

/** First meetings booked this week. Only those booked before `now` count. */
export function mockBooked(now = new Date()): BookedMeeting[] {
  const rows: [number, number, number, string, string, number, number, string][] = [
    [0, 9, 40, 'Ottermint', 'Ravi Menon, CTO', 8, 10, 'Outreach reply · Series B blitz'],
    [0, 15, 10, 'Copperleaf Data', 'Jess Alvarez, VP Eng', 10, 15, 'Slack Connect'],
    [1, 10, 5, 'Wren Analytics', 'Tom Becker, Head of Platform', 9, 11, 'Inbound · pricing page'],
    [2, 8, 50, 'Halcyon Pay', 'Ana Ruiz, Co-founder', 7, 14, 'Outreach reply · Usage spike play'],
    [3, 11, 20, 'Juniper Ops', 'Lee Park, Eng Manager', 11, 9, 'LinkedIn reply'],
    [3, 16, 5, 'Moonrail', 'Chris Dunn, CTO', 9, 15, 'AWS partner referral'],
    [4, 9, 30, 'Pebblepath', 'Mia Chen, Founder', 8, 13, 'Outreach reply'],
  ];
  return rows
    .map(([d, h, m, accountName, contact, md, mh, via], i) => ({
      id: `b${i + 1}`, accountName, contact, bookedAt: at(now, d, h, m), meetingAt: at(now, md, mh), via,
    }))
    .filter((b) => new Date(b.bookedAt) <= now);
}

/** SQOs created this week. */
export function mockSqos(now = new Date()): Sqo[] {
  const rows: [number, number, string, number][] = [
    [0, 13, 'Lumen Health', 38_000],
    [1, 16, 'Northwind Retail', 24_000],
    [3, 14, 'Orbit Media', 52_000],
  ];
  return rows
    .map(([d, h, accountName, amount], i) => ({ id: `q${i + 1}`, accountName, amount, createdAt: at(now, d, h), stage: 'Stage 1 · Qualified' }))
    .filter((q) => new Date(q.createdAt) <= now);
}

/** Rep's average per prior week this quarter (drives the QTD numbers). */
export const mockPriorWeekRates = {
  firstMeetingsBooked: 9.6,
  firstMeetingsHeld: 8.9,
  sqos: 3.5,
  pipeline: 121_000,
  totalMeetings: 21.5,
  sqoToStage2: 0.44,
};

export function mockHistory(now = new Date()) {
  const monday = startOfWeek(now);
  return [11, 9, 10, 8].map((booked, i) => ({
    weekStart: new Date(monday.getTime() - 7 * (4 - i) * 86_400_000).toISOString(),
    booked,
  }));
}

export const mockActivity = { outboundTouches: 64, replyRate: 0.09 };

export const mockAccounts: Account[] = [
  {
    id: 'acc_quanta', name: 'Quanta Commerce', domain: 'quantacommerce.com', segment: 'commercial', industry: 'E-commerce',
    currentStack: ['Next.js', 'Cloudflare Pages', 'Shopify Hydrogen'], owner: 'rep', lastTouch: daysAgo(41), arrPotential: 180_000,
    contacts: [
      { name: 'Priya Shah', title: 'VP Engineering', email: 'priya.shah@quantacommerce.com', persona: 'vp-eng' },
      { name: 'Dan Ortiz', title: 'Head of Frontend', email: 'dan.ortiz@quantacommerce.com', persona: 'frontend-lead' },
    ],
    signals: [
      { type: 'website-visits', detail: '14 visits to /pricing and /enterprise from quantacommerce.com in the last 7 days', observedAt: daysAgo(1), strength: 0.9, source: 'warehouse' },
      { type: 'competitor-on-stack', detail: 'Storefront runs on Cloudflare Pages, which just announced Workers & Pages pricing changes', observedAt: daysAgo(3), strength: 0.8, source: 'warehouse' },
      { type: 'hiring-frontend', detail: '3 open Senior Frontend Engineer (Next.js) roles', observedAt: daysAgo(6), strength: 0.6, source: 'warehouse' },
    ],
  },
  {
    id: 'acc_brightpath', name: 'BrightPath Learning', domain: 'brightpath.ai', segment: 'startup', industry: 'EdTech',
    currentStack: ['Next.js', 'AWS Amplify', 'OpenAI API'], owner: 'rep', lastTouch: daysAgo(90), arrPotential: 95_000,
    contacts: [
      { name: 'Marcus Lee', title: 'Co-founder & CTO', email: 'marcus@brightpath.ai', persona: 'cto' },
      { name: 'Hana Ito', title: 'Staff Engineer, AI', email: 'hana@brightpath.ai', persona: 'eng-manager' },
    ],
    signals: [
      { type: 'funding', detail: 'Raised a $28M Series B 9 days ago', observedAt: daysAgo(9), strength: 0.9, source: 'warehouse' },
      { type: 'free-tier-team-growth', detail: 'Vercel Pro team grew from 4 to 17 members in 30 days', observedAt: daysAgo(2), strength: 0.85, source: 'warehouse' },
      { type: 'tech-change', detail: 'Shipping an AI tutor that calls OpenAI directly, with no gateway, failover or spend controls', observedAt: daysAgo(12), strength: 0.7, source: 'warehouse' },
    ],
  },
  {
    id: 'acc_nimbus', name: 'Nimbus Analytics', domain: 'nimbusanalytics.io', segment: 'commercial', industry: 'B2B SaaS',
    currentStack: ['Next.js', 'Vercel Pro', 'Supabase'], owner: 'rep', lastTouch: daysAgo(15), openOpportunity: false, arrPotential: 120_000,
    contacts: [
      { name: 'Sara Kim', title: 'Engineering Manager, Platform', email: 'sara.kim@nimbusanalytics.io', persona: 'eng-manager' },
      { name: 'Owen Hart', title: 'CTO', email: 'owen@nimbusanalytics.io', persona: 'cto' },
    ],
    signals: [
      { type: 'usage-spike', detail: 'Pro usage up 240% MoM; hit function duration limits 31 times last week', observedAt: daysAgo(2), strength: 0.95, source: 'warehouse' },
      { type: 'docs-visits', detail: 'Read the Fluid compute and Enterprise SSO docs 9 times', observedAt: daysAgo(3), strength: 0.6, source: 'warehouse' },
    ],
  },
  {
    id: 'acc_meridian', name: 'Meridian Bank', domain: 'meridianbank.com', segment: 'enterprise', industry: 'Financial Services',
    currentStack: ['Angular', 'Azure Front Door', 'Akamai'], owner: 'rep', lastTouch: daysAgo(120), arrPotential: 450_000,
    contacts: [
      { name: 'Grace Okafor', title: 'VP, Digital Channels', email: 'grace.okafor@meridianbank.com', persona: 'head-of-product' },
      { name: 'Raj Menon', title: 'Director, Web Engineering', email: 'raj.menon@meridianbank.com', persona: 'eng-manager' },
    ],
    signals: [
      { type: 'hiring-frontend', detail: 'Posted its first-ever "Next.js Platform Lead" role', observedAt: daysAgo(5), strength: 0.8, source: 'warehouse' },
      { type: 'intent', detail: 'Intent surge on "web application firewall" and "bot protection"', observedAt: daysAgo(7), strength: 0.55, source: 'warehouse' },
    ],
  },
  {
    id: 'acc_tidal', name: 'Tidal Media Group', domain: 'tidalmedia.com', segment: 'enterprise', industry: 'Media & Publishing',
    currentStack: ['Gatsby', 'Netlify', 'Contentful'], owner: 'rep', lastTouch: daysAgo(60), arrPotential: 260_000,
    contacts: [
      { name: 'Ivan Petrov', title: 'CTO', email: 'ivan.petrov@tidalmedia.com', persona: 'cto' },
      { name: 'Ana Ruiz', title: 'Head of Product, Web', email: 'ana.ruiz@tidalmedia.com', persona: 'head-of-product' },
    ],
    signals: [
      { type: 'renewal-window', detail: 'Netlify contract renews in ~95 days (from last call notes in Salesforce)', observedAt: daysAgo(4), strength: 0.8, source: 'salesforce' },
      { type: 'competitor-on-stack', detail: 'Still on Gatsby + Netlify; Gatsby is effectively in maintenance mode', observedAt: daysAgo(10), strength: 0.7, source: 'warehouse' },
    ],
  },
  {
    id: 'acc_ridgeline', name: 'Ridgeline Insurance', domain: 'ridgelineins.com', segment: 'enterprise', industry: 'Insurance',
    currentStack: ['Adobe AEM', 'Akamai', 'React'], owner: 'rep', lastTouch: daysAgo(20), arrPotential: 300_000,
    contacts: [
      { name: 'Helen Brooks', title: 'SVP Digital', email: 'helen.brooks@ridgelineins.com', persona: 'head-of-product' },
      { name: 'Tom Nguyen', title: 'Director, Web Platform', email: 'tom.nguyen@ridgelineins.com', persona: 'eng-manager' },
    ],
    signals: [
      { type: 'new-exec', detail: 'New SVP Digital joined 30 days ago from a retail digital team', observedAt: daysAgo(30), strength: 0.75, source: 'warehouse' },
      { type: 'intent', detail: 'Intent surge on "headless CMS" and "composable architecture"', observedAt: daysAgo(4), strength: 0.7, source: 'warehouse' },
    ],
  },
  {
    id: 'acc_forge', name: 'Forge Robotics', domain: 'forgerobotics.dev', segment: 'startup', industry: 'Robotics',
    currentStack: ['Vite', 'Render'], owner: 'rep', lastTouch: daysAgo(5), arrPotential: 30_000,
    contacts: [{ name: 'Leo Grant', title: 'Founder & CEO', email: 'leo@forgerobotics.dev', persona: 'founder' }],
    signals: [
      { type: 'website-visits', detail: '2 visits to the homepage', observedAt: daysAgo(8), strength: 0.2, source: 'warehouse' },
    ],
  },
  {
    id: 'acc_cobalt', name: 'Cobalt Logistics', domain: 'cobaltlogistics.com', segment: 'commercial', industry: 'Logistics',
    currentStack: ['React', 'AWS CloudFront', 'S3'], owner: 'rep', lastTouch: daysAgo(70), arrPotential: 85_000,
    contacts: [{ name: 'Nina Alvarez', title: 'Head of Engineering', email: 'nina.alvarez@cobaltlogistics.com', persona: 'vp-eng' }],
    signals: [
      { type: 'docs-visits', detail: 'Read the Next.js App Router migration guide 4 times', observedAt: daysAgo(11), strength: 0.5, source: 'warehouse' },
    ],
  },
];

export const mockSequences: SequenceStat[] = [
  { id: 'seq1', name: 'Usage Spike → Enterprise Upgrade', owner: 'Jordan Park', persona: 'Eng Manager / Platform', stepsCount: 3, prospectsContacted: 140, replyRate: 0.21, meetingRate: 0.09, sampleOpener: 'Noticed your team hit function duration limits 30+ times last week. Want me to show you what that workload looks like on Fluid compute?' },
  { id: 'seq5', name: 'AI Builders: AI Gateway + AI SDK', owner: 'Jordan Park', persona: 'CTO / AI lead', stepsCount: 3, prospectsContacted: 120, replyRate: 0.19, meetingRate: 0.08, sampleOpener: "You're calling OpenAI directly. AI Gateway adds failover, budgets and observability with a one-line change." },
  { id: 'seq2', name: 'Funded Startup Blitz', owner: 'Casey Monroe', persona: 'Founder / CTO', stepsCount: 4, prospectsContacted: 210, replyRate: 0.17, meetingRate: 0.07, sampleOpener: 'Congrats on the raise. The next 12 months usually means 3x the team on the same infra. Here is how three similar teams kept deploys under 2 minutes.' },
  { id: 'seq3', name: 'Netlify / Gatsby Displacement', owner: 'Riley Tran', persona: 'CTO', stepsCount: 5, prospectsContacted: 95, replyRate: 0.14, meetingRate: 0.06, sampleOpener: 'Gatsby is in maintenance mode. We have a 2-week migration playbook to Next.js on Vercel that keeps your Contentful setup intact.' },
  { id: 'seq4', name: 'Generic Enterprise Intro', owner: 'Team', persona: 'Any', stepsCount: 6, prospectsContacted: 800, replyRate: 0.03, meetingRate: 0.008, sampleOpener: "Vercel is the AI Cloud. I'd love 15 minutes to introduce our platform." },
];

export const mockBenchmarks: RepBenchmark[] = [
  {
    repName: 'Jordan Park', meetingsLast4WeeksAvg: 14.5, touchesPerWeek: 180,
    channelMix: { email: 0.45, linkedin: 0.2, phone: 0.15, 'slack-connect': 0.15, event: 0.05 },
    topPlays: ['Reaches out within 24h of a usage-spike signal', 'AI Gateway pitch to teams calling LLMs directly'],
    notableHabits: ['Blocks 8–10am daily for prospecting', 'Opens a Slack Connect channel on every first reply', 'Always multi-threads to 2+ personas per account'],
  },
  {
    repName: 'Casey Monroe', meetingsLast4WeeksAvg: 12.0, touchesPerWeek: 150,
    channelMix: { email: 0.5, linkedin: 0.3, phone: 0.1, 'slack-connect': 0.05, event: 0.05 },
    topPlays: ['Funding blitz within 7 days of an announcement', 'Founder-to-founder intros through a Vercel exec sponsor'],
    notableHabits: ['Sends LinkedIn voice notes', 'Keeps emails to 3 sentences', 'Asks for 15 minutes, never 30'],
  },
  {
    repName: 'Team median', meetingsLast4WeeksAvg: 9.1, touchesPerWeek: 95,
    channelMix: { email: 0.75, linkedin: 0.15, phone: 0.05, 'slack-connect': 0.02, event: 0.03 },
    topPlays: ['Generic enterprise intro sequence'],
    notableHabits: ['Single-threaded to one contact', 'Prospects ad hoc, mostly on Fridays'],
  },
];

export const mockAnnouncements: Announcement[] = [
  { id: 'a1', postedAt: hoursAgo(20), author: 'Product Marketing', source: 'slack', text: 'Fluid compute is now the default for all new projects. Big cost savings for I/O-bound workloads like AI inference and API calls, because you pay for active CPU rather than wall-clock time.' },
  { id: 'a2', postedAt: daysAgo(3), author: 'AI Platform', source: 'slack', text: 'AI Gateway now supports per-team budgets, automatic provider failover and zero-data-retention routing. Great story for regulated industries.' },
  { id: 'a3', postedAt: daysAgo(6), author: 'Security', source: 'slack', text: 'Vercel Firewall: new managed bot protection ruleset, and BotID is now available on all plans. Enterprise gets custom rules and rate limiting.' },
  { id: 'a4', postedAt: daysAgo(8), author: 'Sales Enablement', source: 'slack', text: 'New this quarter: migration credits for qualified Netlify / Gatsby → Vercel enterprise migrations. Talk to your RVP for approval.' },
];

export const mockCompetitorNews: (CompetitorNewsItem & { salesAngle?: string })[] = [
  { competitor: 'Cloudflare', headline: 'Cloudflare changes Workers & Pages pricing', summary: 'Changes to request-based pricing and included usage on paid plans. High-traffic Pages storefronts are the most exposed.', publishedAt: daysAgo(3), source: 'web', salesAngle: 'Offer a side-by-side cost model on their real traffic before their next bill.' },
  { competitor: 'Netlify', headline: 'Netlify retires its legacy build image', summary: 'Sites on the legacy image must migrate. Older Gatsby sites are the most likely to need rework.', publishedAt: daysAgo(10), source: 'web', salesAngle: "They're touching the build anyway. Make it a move to Next.js on Vercel." },
  { competitor: 'AWS Amplify', headline: 'Amplify Hosting adds partial Next.js 15 support', summary: 'Some App Router features are still unsupported, and Partial Prerendering is not available.', publishedAt: daysAgo(14), source: 'web', salesAngle: 'For Next.js teams on Amplify: first-class framework support with zero config.' },
];

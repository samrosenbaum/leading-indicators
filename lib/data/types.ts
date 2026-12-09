export type DataSource = 'index' | 'salesforce' | 'google-calendar' | 'warehouse' | 'outreach' | 'slack' | 'web' | 'mock';

export interface Meeting {
  id: string;
  title: string;
  start: string; // ISO
  accountName?: string;
  externalAttendees: string[];
  source: DataSource;
  status: 'held' | 'scheduled' | 'cancelled';
}

export interface LeadingIndicatorSnapshot {
  repEmail: string;
  weekStart: string;
  weekEnd: string;
  goal: number;
  held: number;
  scheduled: number;
  /** held + scheduled (not cancelled) */
  projected: number;
  gap: number;
  pace: 'ahead' | 'on-track' | 'behind' | 'at-risk';
  meetings: Meeting[];
  source: DataSource;
  /** Extra indicators if the dashboard exposes them (e.g. new opps, sequences started). */
  otherIndicators?: Record<string, number>;
  /** Meetings per week for prior weeks, oldest first. */
  history?: { weekStart: string; meetings: number }[];
}

export type SignalType =
  | 'usage-spike'
  | 'funding'
  | 'hiring-frontend'
  | 'competitor-on-stack'
  | 'website-visits'
  | 'docs-visits'
  | 'free-tier-team-growth'
  | 'new-exec'
  | 'tech-change'
  | 'intent'
  | 'renewal-window';

export interface AccountSignal {
  type: SignalType;
  detail: string;
  observedAt: string;
  /** 0-1, how strong the signal is */
  strength: number;
  source: DataSource;
}

export interface Contact {
  name: string;
  title: string;
  email?: string;
  linkedin?: string;
  persona: 'cto' | 'vp-eng' | 'eng-manager' | 'head-of-product' | 'founder' | 'frontend-lead' | 'other';
}

export interface Account {
  id: string;
  name: string;
  domain: string;
  segment: 'startup' | 'commercial' | 'enterprise';
  industry: string;
  currentStack: string[];
  owner: string;
  lastTouch?: string;
  openOpportunity?: boolean;
  contacts: Contact[];
  signals: AccountSignal[];
  arrPotential?: number;
}

export interface SequenceStat {
  id: string;
  name: string;
  owner: string;
  persona: string;
  stepsCount: number;
  prospectsContacted: number;
  replyRate: number; // 0-1
  meetingRate: number; // 0-1
  sampleOpener: string;
}

export interface RepBenchmark {
  repName: string;
  meetingsLast4WeeksAvg: number;
  touchesPerWeek: number;
  channelMix: Record<'email' | 'linkedin' | 'phone' | 'slack-connect' | 'event', number>;
  topPlays: string[];
  notableHabits: string[];
}

export interface Announcement {
  id: string;
  postedAt: string;
  author: string;
  text: string;
  permalink?: string;
  source: DataSource;
}

export interface CompetitorNewsItem {
  competitor: string;
  headline: string;
  summary: string;
  url?: string;
  publishedAt?: string;
  source: DataSource;
}

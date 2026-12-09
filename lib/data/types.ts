export type DataSource = 'index' | 'salesforce' | 'google-calendar' | 'warehouse' | 'outreach' | 'slack' | 'web' | 'mock';

export interface Meeting {
  id: string;
  title: string;
  start: string; // ISO
  accountName?: string;
  externalAttendees: string[];
  source: DataSource;
  status: 'held' | 'scheduled' | 'cancelled';
  kind?: 'first' | 'follow-up' | 'customer';
}

/** A first meeting booked this week (the meeting itself is usually next week). */
export interface BookedMeeting {
  id: string;
  accountName: string;
  contact: string;
  bookedAt: string;
  meetingAt: string;
  via: string;
}

export interface Sqo {
  id: string;
  accountName: string;
  amount: number;
  createdAt: string;
  stage: string;
}

export type Pace = 'ahead' | 'on-track' | 'behind' | 'at-risk';

export type IndicatorKey = 'firstMeetingsBooked' | 'firstMeetingsHeld' | 'sqos' | 'pipeline' | 'sqoToStage2' | 'totalMeetings';

export interface Indicator {
  key: IndicatorKey;
  label: string;
  unit: 'count' | 'usd' | 'pct';
  /** Week-to-date actual (for held/total meetings: held so far). */
  week: number;
  /** Still on the calendar this week (meeting indicators only). */
  scheduled?: number;
  /** Full-week plan pace and the minimum to hit commit. */
  plan: number;
  min?: number;
  /** Where plan pace says you should be by now. */
  planByNow: number;
  minByNow?: number;
  pace: Pace;
  /** Quarter to date. */
  qtd?: number;
  qtdPerWeek?: number;
  quarterPlan?: number;
}

export interface LeadingIndicatorSnapshot {
  repEmail: string;
  weekStart: string;
  weekEnd: string;
  source: DataSource;
  /** Fraction of the work week elapsed (0-1). */
  elapsed: number;
  workDaysLeft: number;
  quarter: {
    label: string;
    week: number;
    weeks: number;
    quota: number;
    planBookings: number;
    /** Bookings the rep's QTD pipeline pace implies for the quarter. */
    projectedBookings: number;
    projectedPctOfQuota: number;
  };
  indicators: Indicator[];
  /** First meetings on this week's calendar. */
  firstMeetings: Meeting[];
  booked: BookedMeeting[];
  sqos: Sqo[];
  activity?: { outboundTouches: number; replyRate: number };
  /** First meetings booked per week for prior weeks, oldest first. */
  history?: { weekStart: string; booked: number }[];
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
  /** First meetings booked per week, 4-week average. */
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

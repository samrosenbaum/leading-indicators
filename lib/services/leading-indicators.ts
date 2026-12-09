import { config } from '../config';
import { callIndexTool } from '../data/sources/index-mcp';
import { calendarEnabled, calendarMeetings } from '../data/sources/google-calendar';
import { salesforceEnabled, salesforceMeetings } from '../data/sources/salesforce';
import {
  mockActivity, mockBooked, mockHistory, mockMeetings, mockOtherMeetings, mockPriorWeekRates, mockSqos,
} from '../data/mock';
import type { BookedMeeting, DataSource, Indicator, LeadingIndicatorSnapshot, Meeting, Pace, Sqo } from '../data/types';
import { endOfWeek, quarterOf, startOfWeek, workDaysLeft, workWeekElapsed } from '../time';

type Raw = {
  source: DataSource;
  firstMeetings: Meeting[];
  otherMeetings: Meeting[];
  booked: BookedMeeting[];
  sqos: Sqo[];
  prior?: typeof mockPriorWeekRates;
  history?: LeadingIndicatorSnapshot['history'];
  activity?: LeadingIndicatorSnapshot['activity'];
  /** Index can hand back finished numbers; they win over counting. */
  overrides?: Partial<Record<Indicator['key'], number>>;
};

/**
 * Resolution order (first one that works wins):
 *   1. Index MCP leading-indicator dashboard (source of truth GTM already uses)
 *   2. Google Calendar (meetings only)
 *   3. Salesforce Events (meetings only)
 *   4. Seeded mock data
 */
export async function getLeadingIndicators(now = new Date()): Promise<LeadingIndicatorSnapshot> {
  const from = startOfWeek(now);
  const to = endOfWeek(now);
  const errors: string[] = [];

  try {
    const fromIndex = await callIndexTool(/leading.?indicator/i, { email: config.rep.email, weekStart: from.toISOString().slice(0, 10) });
    const overrides = parseIndexSnapshot(fromIndex);
    if (overrides) return build({ source: 'index', firstMeetings: [], otherMeetings: [], booked: [], sqos: [], overrides }, now);
  } catch (e) {
    errors.push(`index: ${(e as Error).message}`);
  }

  const attempts: [DataSource, () => boolean, () => Promise<Meeting[]>][] = [
    ['google-calendar', calendarEnabled, () => calendarMeetings(from, to)],
    ['salesforce', salesforceEnabled, () => salesforceMeetings(config.rep.email, from, to)],
  ];
  for (const [source, enabled, load] of attempts) {
    if (!enabled()) continue;
    try {
      const meetings = await load();
      return build({ source, firstMeetings: meetings, otherMeetings: [], booked: [], sqos: [] }, now);
    } catch (e) {
      errors.push(`${source}: ${(e as Error).message}`);
    }
  }
  if (errors.length) console.warn('[leading-indicators] fell back to mock:', errors);
  // Demo: shaped like the Index Leading Indicators dashboard.
  return build({
    source: 'index',
    firstMeetings: mockMeetings(now),
    otherMeetings: mockOtherMeetings(now),
    booked: mockBooked(now),
    sqos: mockSqos(now),
    prior: mockPriorWeekRates,
    history: mockHistory(now),
    activity: mockActivity,
  }, now);
}

/** The Index dashboard's exact shape isn't pinned down yet: accept a few likely keys. */
function parseIndexSnapshot(raw: unknown): Raw['overrides'] | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const pick = (...keys: string[]) => keys.map((k) => r[k]).find((v): v is number => typeof v === 'number');
  const out: Raw['overrides'] = {
    firstMeetingsBooked: pick('firstMeetingsBooked', 'first_meetings_booked'),
    firstMeetingsHeld: pick('firstMeetingsHeld', 'first_meetings_held', 'meetingsHeld'),
    sqos: pick('sqos', 'sqosCreated', 'sqos_created'),
    pipeline: pick('pipeline', 'pipelineCreated', 'pipeline_created'),
    totalMeetings: pick('totalMeetings', 'total_meetings'),
    sqoToStage2: pick('sqoToStage2', 'sqo_to_stage2'),
  };
  return Object.values(out).some((v) => v !== undefined) ? out : undefined;
}

function paceOf(actual: number, planByNow: number, minByNow: number, elapsed: number): Pace {
  if (elapsed < 0.08) return 'on-track'; // Monday morning: nothing to judge yet
  if (actual >= planByNow) return 'ahead';
  if (actual >= minByNow) return 'on-track';
  if (actual >= minByNow * 0.75) return 'behind';
  return 'at-risk';
}

function build(raw: Raw, now: Date): LeadingIndicatorSnapshot {
  const { plan } = config;
  const w = plan.weekly;
  const elapsed = workWeekElapsed(now);
  const q = quarterOf(now);
  const priorWeeks = q.week - 1;
  const weeksSoFar = Math.max(0.2, priorWeeks + elapsed);
  const prior = raw.prior;
  const o = raw.overrides ?? {};

  const live = (ms: Meeting[]) => ms.filter((m) => m.status !== 'cancelled');
  const first = live(raw.firstMeetings);
  const all = [...first, ...live(raw.otherMeetings)];
  const heldFirst = o.firstMeetingsHeld ?? first.filter((m) => m.status === 'held').length;
  const heldAll = o.totalMeetings ?? all.filter((m) => m.status === 'held').length;

  /** A run-rate indicator: judged against plan × fraction of the week gone. */
  const runRate = (key: Indicator['key'], label: string, unit: Indicator['unit'], week: number, t: { plan: number; min: number; quarter: number }): Indicator => {
    const qtd = prior ? Math.round(prior[key as keyof typeof prior] * priorWeeks) + week : undefined;
    return {
      key, label, unit, week, plan: t.plan, min: t.min,
      planByNow: t.plan * elapsed, minByNow: t.min * elapsed,
      pace: paceOf(week, t.plan * elapsed, t.min * elapsed, elapsed),
      qtd, qtdPerWeek: qtd !== undefined ? qtd / weeksSoFar : undefined, quarterPlan: t.quarter,
    };
  };
  /** A calendar indicator: held so far + still booked, judged on where the week lands. */
  const calendar = (key: Indicator['key'], label: string, held: number, scheduled: number, t: { plan: number; min?: number; quarter?: number }): Indicator => {
    const projected = held + scheduled;
    const min = t.min ?? t.plan * 0.9;
    const qtd = prior ? Math.round(prior[key as keyof typeof prior] * priorWeeks) + held : undefined;
    return {
      key, label, unit: 'count', week: held, scheduled, plan: t.plan, min: t.min,
      planByNow: t.plan * elapsed, minByNow: t.min !== undefined ? t.min * elapsed : undefined,
      pace: projected >= t.plan ? 'ahead' : projected >= min ? 'on-track' : projected >= min * 0.8 ? 'behind' : 'at-risk',
      qtd, qtdPerWeek: qtd !== undefined ? qtd / weeksSoFar : undefined, quarterPlan: t.quarter,
    };
  };

  const pipelineWeek = o.pipeline ?? raw.sqos.reduce((a, s) => a + s.amount, 0);
  const indicators: Indicator[] = [
    runRate('firstMeetingsBooked', 'First meetings booked', 'count', o.firstMeetingsBooked ?? raw.booked.length, w.firstMeetingsBooked),
    calendar('firstMeetingsHeld', 'First meetings held', heldFirst, first.length - first.filter((m) => m.status === 'held').length, w.firstMeetingsHeld),
    runRate('sqos', 'SQOs created', 'count', o.sqos ?? raw.sqos.length, w.sqos),
    runRate('pipeline', 'Pipeline created', 'usd', pipelineWeek, w.pipeline),
    {
      key: 'sqoToStage2', label: 'SQO → Stage 2', unit: 'pct',
      week: o.sqoToStage2 ?? prior?.sqoToStage2 ?? 0, plan: w.sqoToStage2.plan, planByNow: w.sqoToStage2.plan,
      pace: (o.sqoToStage2 ?? prior?.sqoToStage2 ?? 0) >= w.sqoToStage2.plan ? 'on-track' : 'behind',
    },
    calendar('totalMeetings', 'Total meetings', heldAll, all.length - all.filter((m) => m.status === 'held').length, w.totalMeetings),
  ];

  // Bookings follow pipeline: at 3x coverage, $1.8M of pipeline books ~$600K.
  const pipe = indicators.find((i) => i.key === 'pipeline')!;
  const pipelinePerWeek = pipe.qtdPerWeek ?? pipe.week / Math.max(0.2, elapsed);
  const projectedBookings = Math.round((pipelinePerWeek * plan.weeksPerQuarter) / plan.pipelineCoverage / 1000) * 1000;

  return {
    repEmail: config.rep.email,
    weekStart: startOfWeek(now).toISOString(),
    weekEnd: endOfWeek(now).toISOString(),
    source: raw.source,
    elapsed,
    workDaysLeft: workDaysLeft(now),
    quarter: {
      label: q.label, week: q.week, weeks: q.weeks, quota: plan.quota, planBookings: plan.planBookings,
      projectedBookings, projectedPctOfQuota: projectedBookings / plan.quota,
    },
    indicators,
    firstMeetings: first.sort((a, b) => a.start.localeCompare(b.start)),
    booked: raw.booked.sort((a, b) => a.bookedAt.localeCompare(b.bookedAt)),
    sqos: raw.sqos,
    activity: raw.activity,
    history: raw.history,
  };
}

/** Convenience lookups for writers and UI. */
export const indicator = (s: LeadingIndicatorSnapshot, key: Indicator['key']) => s.indicators.find((i) => i.key === key)!;

import { config } from '../config';
import { callIndexTool } from '../data/sources/index-mcp';
import { calendarEnabled, calendarMeetings } from '../data/sources/google-calendar';
import { salesforceEnabled, salesforceMeetings } from '../data/sources/salesforce';
import { mockHistory, mockMeetings, mockOtherIndicators } from '../data/mock';
import type { DataSource, LeadingIndicatorSnapshot, Meeting } from '../data/types';
import { endOfWeek, startOfWeek, workWeekElapsed } from '../time';

/**
 * Resolution order (first one that works wins):
 *   1. Index MCP leading-indicator dashboard (source of truth GTM already uses)
 *   2. Google Calendar (external-attendee meetings)
 *   3. Salesforce Events
 *   4. Seeded mock data
 */
export async function getLeadingIndicators(now = new Date()): Promise<LeadingIndicatorSnapshot> {
  const from = startOfWeek(now);
  const to = endOfWeek(now);
  const goal = config.weeklyMeetingGoal;
  const errors: string[] = [];

  try {
    const fromIndex = await callIndexTool(/leading.?indicator/i, {
      email: config.rep.email,
      weekStart: from.toISOString().slice(0, 10),
    });
    const parsed = parseIndexSnapshot(fromIndex);
    if (parsed) return finalize(parsed.meetings, 'index', from, to, goal, now, parsed);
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
      return finalize(await load(), source, from, to, goal, now);
    } catch (e) {
      errors.push(`${source}: ${(e as Error).message}`);
    }
  }
  if (errors.length) console.warn('[leading-indicators] fell back to mock:', errors);
  // Demo: shaped like the Index Leading Indicators dashboard.
  return {
    ...finalize(mockMeetings(now), 'index', from, to, goal, now, { otherIndicators: mockOtherIndicators }),
    history: mockHistory(now),
  };
}

/** The Index dashboard's exact shape isn't pinned down yet: accept a few likely ones. */
function parseIndexSnapshot(raw: unknown):
  | { meetings: Meeting[]; held?: number; scheduled?: number; otherIndicators?: Record<string, number> }
  | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === 'number' ? v : undefined);
  const held = num(r.meetingsHeld) ?? num(r.meetings_held) ?? num(r.meetings);
  if (held === undefined) return undefined;
  const otherIndicators = Object.fromEntries(
    Object.entries(r).filter(([k, v]) => typeof v === 'number' && !/meeting/i.test(k)),
  ) as Record<string, number>;
  return {
    meetings: Array.isArray(r.meetingList) ? (r.meetingList as Meeting[]) : [],
    held,
    scheduled: num(r.meetingsScheduled) ?? num(r.meetings_scheduled) ?? 0,
    otherIndicators,
  };
}

function finalize(
  meetings: Meeting[],
  source: DataSource,
  from: Date,
  to: Date,
  goal: number,
  now: Date,
  override?: { held?: number; scheduled?: number; otherIndicators?: Record<string, number> },
): LeadingIndicatorSnapshot {
  const live = meetings.filter((m) => m.status !== 'cancelled');
  const held = override?.held ?? live.filter((m) => m.status === 'held').length;
  const scheduled = override?.scheduled ?? live.filter((m) => m.status === 'scheduled').length;
  const projected = held + scheduled;
  const elapsed = workWeekElapsed(now);
  const expectedByNow = goal * elapsed;

  let pace: LeadingIndicatorSnapshot['pace'];
  if (projected >= goal) pace = held >= expectedByNow ? 'ahead' : 'on-track';
  else if (projected >= goal * 0.7) pace = 'behind';
  else pace = 'at-risk';

  return {
    repEmail: config.rep.email,
    weekStart: from.toISOString(),
    weekEnd: to.toISOString(),
    goal,
    held,
    scheduled,
    projected,
    gap: Math.max(0, goal - projected),
    pace,
    meetings: meetings.sort((a, b) => a.start.localeCompare(b.start)),
    source,
    otherIndicators: override?.otherIndicators,
  };
}

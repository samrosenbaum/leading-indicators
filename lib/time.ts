/**
 * All "week" math runs on the rep's wall clock (Pacific), not the server's.
 * Vercel functions run in UTC, so using local Date setters would put a
 * "10am" meeting at 2am for a rep in San Francisco.
 */
export const REP_TZ = 'America/Los_Angeles';

const fmt = new Intl.DateTimeFormat('en-US', {
  timeZone: REP_TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
});

/** Offset of the rep's time zone from UTC at `d`, in ms (negative for Pacific). */
function tzOffsetMs(d: Date) {
  const parts = fmt.formatToParts(d);
  const g = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const asUTC = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'), g('second'));
  return asUTC - Math.floor(d.getTime() / 1000) * 1000;
}
/** A Date whose UTC fields read as the rep's wall clock. */
const toWall = (d: Date) => new Date(d.getTime() + tzOffsetMs(d));
const fromWall = (w: Date) => {
  const guess = new Date(w.getTime() - tzOffsetMs(w));
  return new Date(w.getTime() - tzOffsetMs(guess));
};

/** Monday 00:00 (rep's time zone) of the week containing `d`. */
export function startOfWeek(d = new Date()) {
  const w = toWall(d);
  const day = w.getUTCDay(); // 0 = Sunday
  w.setUTCDate(w.getUTCDate() + (day === 0 ? -6 : 1 - day));
  w.setUTCHours(0, 0, 0, 0);
  return fromWall(w);
}

export function endOfWeek(d = new Date()) {
  const w = toWall(startOfWeek(d));
  w.setUTCDate(w.getUTCDate() + 7);
  return new Date(fromWall(w).getTime() - 1);
}

/** `hour:minute` rep time on Monday + `dayOffset` of the week containing `now`. */
export function atWeekday(now: Date, dayOffset: number, hour: number, minute = 0) {
  const w = toWall(startOfWeek(now));
  w.setUTCDate(w.getUTCDate() + dayOffset);
  w.setUTCHours(hour, minute, 0, 0);
  return fromWall(w);
}

/** Fraction of the work week (Mon-Fri, 9-6 rep time) elapsed. */
export function workWeekElapsed(now = new Date()) {
  let hours = 0;
  for (let i = 0; i < 5; i++) {
    const start = atWeekday(now, i, 9);
    const end = atWeekday(now, i, 18);
    if (now >= end) hours += 9;
    else if (now > start) hours += (now.getTime() - start.getTime()) / 3_600_000;
  }
  return Math.min(1, hours / 45);
}

/** Working days left this week, counting today if it isn't over. */
export function workDaysLeft(now = new Date()) {
  let n = 0;
  for (let i = 0; i < 5; i++) if (now < atWeekday(now, i, 18)) n++;
  return n;
}

/** Calendar quarter: week number (1-13) the current week falls in. */
export function quarterOf(now = new Date()) {
  const w = toWall(now);
  const q = Math.floor(w.getUTCMonth() / 3);
  const qStart = fromWall(new Date(Date.UTC(w.getUTCFullYear(), q * 3, 1)));
  const firstMonday = startOfWeek(qStart);
  const week = Math.floor((startOfWeek(now).getTime() - firstMonday.getTime()) / (7 * 86_400_000)) + 1;
  return { label: `Q${q + 1}`, week: Math.min(13, Math.max(1, week)), weeks: 13 };
}

/** Monday 00:00 local time of the week containing `d`. */
export function startOfWeek(d = new Date()) {
  const out = new Date(d);
  const day = out.getDay(); // 0 = Sunday
  const diff = day === 0 ? -6 : 1 - day;
  out.setDate(out.getDate() + diff);
  out.setHours(0, 0, 0, 0);
  return out;
}

export function endOfWeek(d = new Date()) {
  const start = startOfWeek(d);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  end.setMilliseconds(-1);
  return end;
}

/** Fraction of the work week (Mon-Fri, 9-6) elapsed. */
export function workWeekElapsed(now = new Date()) {
  const start = startOfWeek(now);
  const hoursPerDay = 9;
  let elapsed = 0;
  for (let i = 0; i < 5; i++) {
    const dayStart = new Date(start);
    dayStart.setDate(dayStart.getDate() + i);
    dayStart.setHours(9, 0, 0, 0);
    const dayEnd = new Date(dayStart);
    dayEnd.setHours(18, 0, 0, 0);
    if (now >= dayEnd) elapsed += hoursPerDay;
    else if (now > dayStart) elapsed += (now.getTime() - dayStart.getTime()) / 3_600_000;
  }
  return Math.min(1, elapsed / (hoursPerDay * 5));
}

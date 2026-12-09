import { config } from '../../config';
import type { Meeting } from '../types';

export const calendarEnabled = () => Boolean(config.google.calendarAccessToken);

type GEvent = {
  id: string;
  summary?: string;
  status?: string;
  start?: { dateTime?: string; date?: string };
  attendees?: { email: string; responseStatus?: string; self?: boolean }[];
};

/**
 * Customer meetings from the rep's primary calendar: any event with at least
 * one attendee outside the internal domains that wasn't declined/cancelled.
 */
export async function calendarMeetings(from: Date, to: Date): Promise<Meeting[]> {
  const params = new URLSearchParams({
    timeMin: from.toISOString(),
    timeMax: to.toISOString(),
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '250',
  });
  const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`, {
    headers: { Authorization: `Bearer ${config.google.calendarAccessToken}` },
  });
  if (!res.ok) throw new Error(`Google Calendar failed: ${res.status}`);
  const { items = [] } = (await res.json()) as { items?: GEvent[] };
  const now = new Date();
  const isInternal = (email: string) => config.internalDomains.some((d) => email.toLowerCase().endsWith(`@${d}`));

  return items.flatMap((e) => {
    const start = e.start?.dateTime ?? e.start?.date;
    if (!start) return [];
    const external = (e.attendees ?? []).filter((a) => !a.self && !isInternal(a.email) && a.responseStatus !== 'declined');
    if (external.length === 0) return [];
    const self = e.attendees?.find((a) => a.self);
    const cancelled = e.status === 'cancelled' || self?.responseStatus === 'declined';
    return [{
      id: e.id,
      title: e.summary ?? '(no title)',
      start,
      accountName: external[0]?.email.split('@')[1],
      externalAttendees: external.map((a) => a.email),
      source: 'google-calendar' as const,
      status: cancelled ? 'cancelled' : new Date(start) < now ? 'held' : 'scheduled',
    } satisfies Meeting];
  });
}

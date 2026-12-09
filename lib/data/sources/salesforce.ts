import { config } from '../../config';
import type { Account, Meeting } from '../types';

async function soql<T>(query: string): Promise<T[]> {
  const { instanceUrl, accessToken } = config.salesforce;
  const url = `${instanceUrl}/services/data/v62.0/query?q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) throw new Error(`Salesforce query failed: ${res.status} ${await res.text()}`);
  const json = (await res.json()) as { records: T[] };
  return json.records;
}

export const salesforceEnabled = () =>
  Boolean(config.salesforce.instanceUrl && config.salesforce.accessToken);

const sfDate = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');

/** Meetings logged as Events owned by the rep in the window. */
export async function salesforceMeetings(repEmail: string, from: Date, to: Date): Promise<Meeting[]> {
  type Row = { Id: string; Subject: string; StartDateTime: string; Account?: { Name: string }; Type?: string };
  const rows = await soql<Row>(
    `SELECT Id, Subject, StartDateTime, Account.Name, Type FROM Event
     WHERE Owner.Email = '${repEmail.replace(/'/g, "\\'")}'
       AND StartDateTime >= ${sfDate(from)} AND StartDateTime <= ${sfDate(to)}`,
  );
  const now = new Date();
  return rows
    .filter((r) => !r.Type || /meeting|call|demo|discovery/i.test(r.Type))
    .map((r) => ({
      id: r.Id,
      title: r.Subject,
      start: r.StartDateTime,
      accountName: r.Account?.Name,
      externalAttendees: [],
      source: 'salesforce' as const,
      status: new Date(r.StartDateTime) < now ? ('held' as const) : ('scheduled' as const),
    }));
}

/** The rep's owned accounts (signals get merged in from the warehouse). */
export async function salesforceAccounts(repEmail: string): Promise<Account[]> {
  type Row = { Id: string; Name: string; Website?: string; Industry?: string; LastActivityDate?: string };
  const rows = await soql<Row>(
    `SELECT Id, Name, Website, Industry, LastActivityDate FROM Account
     WHERE Owner.Email = '${repEmail.replace(/'/g, "\\'")}' LIMIT 500`,
  );
  return rows.map((r) => ({
    id: r.Id,
    name: r.Name,
    domain: (r.Website ?? '').replace(/^https?:\/\//, '').replace(/\/.*$/, ''),
    segment: 'commercial',
    industry: r.Industry ?? 'Unknown',
    currentStack: [],
    owner: repEmail,
    lastTouch: r.LastActivityDate,
    contacts: [],
    signals: [],
  }));
}

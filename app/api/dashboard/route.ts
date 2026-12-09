import { config, integrationStatus } from '@/lib/config';
import { getLeadingIndicators } from '@/lib/services/leading-indicators';

export const dynamic = 'force-dynamic';

export async function GET() {
  const snapshot = await getLeadingIndicators();
  const live = integrationStatus();
  const demo = config.mode === 'demo';
  const sources = [
    { name: 'Index', detail: 'Leading Indicators dashboard', on: demo || live.index },
    { name: 'Salesforce', detail: 'Accounts, opps, activity', on: demo || live.salesforce },
    { name: 'Google Calendar', detail: 'Customer meetings', on: demo || live.googleCalendar },
    { name: 'Snowflake', detail: 'Signals: usage, intent, web', on: demo || live.warehouse },
    { name: 'Outreach', detail: 'Sequence performance', on: demo || live.outreach },
    { name: 'Slack', detail: '#edp-announcements, Connect', on: demo || live.slack },
  ];
  return Response.json({ rep: config.rep, snapshot, sources });
}

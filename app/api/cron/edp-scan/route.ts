import { generateText } from 'ai';
import { config } from '@/lib/config';
import { authorizeCron } from '@/lib/cron';
import { llmAvailable } from '@/lib/llm';
import { topAccounts } from '@/lib/services/accounts';
import { getRecentReleases } from '@/lib/services/releases';
import { dmRep } from '@/lib/slack';

export const maxDuration = 300;

/** Weekday morning: turn the last day of #edp-announcements into PG plays for the rep's book. */
export async function GET(request: Request) {
  if (!authorizeCron(request)) return new Response('unauthorized', { status: 401 });
  const [{ announcements }, { ranked }] = await Promise.all([getRecentReleases(1), topAccounts(15)]);
  if (announcements.length === 0) return Response.json({ skipped: 'no new announcements' });
  if (!llmAvailable()) return Response.json({ announcements, note: 'LLM not configured; no digest generated' });

  const { text } = await generateText({
    model: config.model,
    prompt: `New Vercel releases from #edp-announcements:
${announcements.map((a) => `- ${a.text}`).join('\n')}

The rep's top accounts and signals:
${ranked.map((r) => `- ${r.account.name} (${r.account.currentStack.join(', ')}): ${r.reasons.slice(0, 2).join('; ')}`).join('\n')}

Write a Slack message (mrkdwn) for the rep: for each release that matters, a 1-line PG play naming which 1-3 accounts to hit and a one-sentence opener. Max 8 bullets. Skip releases with no fit.`,
  });
  const sent = await dmRep(`:sparkles: *New Vercel value → PG plays*\n${text}`);
  return Response.json({ sent, text });
}

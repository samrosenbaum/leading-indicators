import { generateText } from 'ai';
import { config } from '@/lib/config';
import { authorizeCron } from '@/lib/cron';
import { llmAvailable } from '@/lib/llm';
import { getAccounts } from '@/lib/services/accounts';
import { scanCompetitorNews } from '@/lib/services/competitors';
import { dmRep } from '@/lib/slack';

export const maxDuration = 300;

/** Weekday morning: fresh competitor scan; DM the rep only when something maps to their book. */
export async function GET(request: Request) {
  if (!authorizeCron(request)) return new Response('unauthorized', { status: 401 });
  const news = await scanCompetitorNews({ force: true });
  const { accounts } = await getAccounts();
  const exposed = news.items.map((n) => ({
    ...n,
    accounts: accounts.filter((a) => a.currentStack.some((s) => s.toLowerCase().includes(n.competitor.toLowerCase().split(' ')[0]))).map((a) => a.name),
  }));
  const actionable = exposed.filter((n) => n.accounts.length > 0);
  if (actionable.length === 0 || !llmAvailable()) return Response.json({ news: exposed, sent: false });

  const { text } = await generateText({
    model: config.model,
    prompt: `Competitor news with the rep's affected accounts:
${actionable.map((n) => `- ${n.competitor}: ${n.headline} — ${n.summary} ${n.url ?? ''}\n  Accounts on it: ${n.accounts.join(', ')}`).join('\n')}

Write a short Slack mrkdwn alert for the rep: per item, why it matters for selling Vercel, which accounts to hit, and a one-line opener. Factual, no hype.`,
  });
  const sent = await dmRep(`:rotating_light: *Competitor watch*\n${text}`);
  return Response.json({ sent, text, news: exposed });
}

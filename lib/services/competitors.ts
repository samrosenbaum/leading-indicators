import { gateway, generateText, isStepCount, Output } from 'ai';
import { z } from 'zod';
import { config } from '../config';
import { kv } from '../kv';
import { llmAvailable } from '../llm';
import { mockCompetitorNews } from '../data/mock';
import type { CompetitorNewsItem, DataSource } from '../data/types';

export const COMPETITORS = ['Cloudflare', 'Netlify', 'AWS Amplify', 'Render', 'Fly.io', 'Railway', 'Akamai', 'Azure Static Web Apps'];

const CACHE_KEY = 'competitor-news:latest';

const newsSchema = z.object({
  items: z.array(
    z.object({
      competitor: z.string(),
      headline: z.string(),
      summary: z.string().describe('1-2 sentences, factual'),
      salesAngle: z.string().describe('How a Vercel rep could use this in outreach, or "none"'),
      url: z.string().optional(),
      publishedAt: z.string().optional(),
    }),
  ),
});

export type CompetitorNews = { items: (CompetitorNewsItem & { salesAngle?: string })[]; source: DataSource; scannedAt: string };

/** Live web scan via AI Gateway's Perplexity search. Cached so chat stays fast. */
export async function scanCompetitorNews(opts: { competitors?: string[]; force?: boolean } = {}): Promise<CompetitorNews> {
  if (!opts.force) {
    const cached = await kv.get<CompetitorNews>(CACHE_KEY);
    if (cached && Date.now() - new Date(cached.scannedAt).getTime() < 12 * 3_600_000) return cached;
  }
  if (config.mode === 'demo' || !llmAvailable()) {
    return { items: mockCompetitorNews, source: 'web', scannedAt: new Date(Date.now() - 2 * 3_600_000).toISOString() };
  }
  const competitors = opts.competitors ?? COMPETITORS;
  const { output } = await generateText({
    model: config.model,
    tools: { search: gateway.tools.perplexitySearch({ searchRecencyFilter: 'week', maxResults: 8 }) },
    stopWhen: isStepCount(8),
    output: Output.object({ schema: newsSchema }),
    prompt: `Find news from the last 7 days about these Vercel competitors: ${competitors.join(', ')}.
Prioritize anything a sales rep could act on: pricing changes, outages, deprecations, product launches, layoffs, leadership changes, acquisitions, security incidents, policy/ToS changes.
Skip generic marketing posts. Only include items you found in search results, with URLs.`,
  });
  const result: CompetitorNews = {
    items: output.items.map((i) => ({ ...i, source: 'web' as const })),
    source: 'web',
    scannedAt: new Date().toISOString(),
  };
  await kv.set(CACHE_KEY, result, 60 * 60 * 24);
  return result;
}

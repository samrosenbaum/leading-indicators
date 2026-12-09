/**
 * Exercises every service without an LLM, on whatever sources are configured
 * (mock by default). Run: pnpm smoke
 */
import { integrationStatus } from '../lib/config';
import { topAccounts } from '../lib/services/accounts';
import { scanCompetitorNews } from '../lib/services/competitors';
import { getLeadingIndicators } from '../lib/services/leading-indicators';
import { getRepBenchmarks, getTopSequences } from '../lib/services/playbook';
import { getRecentReleases } from '../lib/services/releases';
import { createSharedChannel, postKickoffIfPending } from '../lib/slack';

async function main() {
  console.log('integrations', integrationStatus());

  const li = await getLeadingIndicators();
  console.log(`
Leading Indicators (${li.source}), ${li.quarter.label} week ${li.quarter.week}:`);
  for (const i of li.indicators) console.log(`  ${i.label}: ${i.week}${i.scheduled !== undefined ? ` +${i.scheduled}` : ''} (plan by now ${i.planByNow.toFixed(1)}) → ${i.pace}`);
  console.log(`  Forecast: $${li.quarter.projectedBookings} (${Math.round(li.quarter.projectedPctOfQuota * 100)}% of commit)`);

  const { ranked, source } = await topAccounts(5);
  console.log(`\nTop 5 accounts (${source}):`);
  for (const r of ranked) console.log(`  ${r.score.toString().padStart(5)}  ${r.account.name} — ${r.topSignal?.detail}`);

  const seq = await getTopSequences(3);
  console.log(`\nTop sequences (${seq.source}):`, seq.sequences.map((s) => `${s.name} ${(s.replyRate * 100).toFixed(0)}%`));
  const bench = await getRepBenchmarks();
  console.log(`Benchmarks (${bench.source}):`, bench.benchmarks.map((b) => `${b.repName} ${b.meetingsLast4WeeksAvg}/wk`));

  const rel = await getRecentReleases();
  console.log(`\nReleases (${rel.source}): ${rel.announcements.length}`);
  const comp = await scanCompetitorNews();
  console.log(`Competitor news (${comp.source}): ${comp.items.map((i) => i.headline).join(' | ')}`);

  const ch = await createSharedChannel({ accountName: 'Quanta Commerce', emails: ['priya@quanta.example'], kickoffMessage: 'Hey {{prospect}} 👋 thanks for joining!' });
  console.log(`\nShared channel: #${ch.channelName} (${ch.channelId}) mock=${Boolean(ch.mock)}`);
  if (ch.mock) {
    console.log('kickoff →', await postKickoffIfPending(ch.channelId, 'U123'));
    console.log('second join (idempotent) →', await postKickoffIfPending(ch.channelId, 'U123'));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

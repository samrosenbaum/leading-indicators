import { mockBenchmarks, mockSequences } from '../data/mock';
import { callIndexTool } from '../data/sources/index-mcp';
import { outreachEnabled, outreachSequences } from '../data/sources/outreach';
import type { DataSource, RepBenchmark, SequenceStat } from '../data/types';

export async function getTopSequences(limit = 5): Promise<{ sequences: SequenceStat[]; source: DataSource }> {
  if (outreachEnabled()) {
    try {
      return { sequences: (await outreachSequences()).slice(0, limit), source: 'outreach' };
    } catch (e) {
      console.warn('[playbook] outreach failed', e);
    }
  }
  return { sequences: [...mockSequences].sort((a, b) => b.replyRate - a.replyRate).slice(0, limit), source: 'outreach' };
}

/** Top-performing reps vs. the median, from the Index leaderboard if available. */
export async function getRepBenchmarks(): Promise<{ benchmarks: RepBenchmark[]; source: DataSource }> {
  try {
    const raw = await callIndexTool(/leaderboard|top.?reps|benchmark/i, { metric: 'meetings', weeks: 4 });
    if (Array.isArray(raw) && raw.length) return { benchmarks: raw as RepBenchmark[], source: 'index' };
  } catch (e) {
    console.warn('[playbook] index leaderboard failed', e);
  }
  return { benchmarks: mockBenchmarks, source: 'index' };
}

/**
 * Play miner.
 *
 * Live pipeline (Phase 2), run nightly:
 *   1. Collect wins: Slack (#*-wins, #competitive-intel, team channels), team
 *      meeting notes (Notion / Google Docs), Gong call topics, Salesforce opps
 *      with attributed source, and Outreach sequence stats.
 *   2. Extract candidate plays with an LLM (trigger, steps, talk track, quote).
 *   3. Cluster duplicates across teams and attach proof from Salesforce/Outreach
 *      (meetings booked, reply rate vs. baseline, pipeline).
 *   4. Match each play to every rep's book using the same account signals the
 *      Coach ranks on, so "Run play" is one click.
 * Demo mode returns the seeded output of that pipeline.
 */
import { mockPlays, SOURCE_STATS, type Play } from '../data/plays';
import { getAccounts, scoreAccount } from './accounts';

export interface MatchedAccount {
  id: string;
  name: string;
  reason: string;
}

export type PlayWithMatches = Play & { matches: MatchedAccount[] };

export async function getPlays(): Promise<{ plays: PlayWithMatches[]; stats: typeof SOURCE_STATS }> {
  const { accounts } = await getAccounts();
  const plays = mockPlays.map((play) => {
    const matches = accounts
      .filter((a) => {
        if (play.appliesToAllReplies) return false;
        const stackOk = !play.stackIncludes || a.currentStack.some((s) => play.stackIncludes!.some((x) => s.includes(x)));
        const industryOk = !play.industries || play.industries.includes(a.industry);
        const sig = a.signals.some((s) => play.triggerSignals.includes(s.type));
        return stackOk && industryOk && sig;
      })
      .map((a) => ({ a, score: scoreAccount(a).score }))
      .sort((x, y) => y.score - x.score)
      .slice(0, 3)
      .map(({ a }) => ({
        id: a.id,
        name: a.name,
        reason: a.signals.find((s) => play.triggerSignals.includes(s.type))?.detail ?? '',
      }));
    return { ...play, matches };
  });
  return { plays, stats: SOURCE_STATS };
}

export async function findPlay(nameOrId: string) {
  const { plays } = await getPlays();
  const q = nameOrId.toLowerCase();
  return (
    plays.find((p) => p.id === q || q.includes(p.name.toLowerCase()) || p.name.toLowerCase().includes(q)) ??
    plays.find((p) => q.split(/\W+/).filter((w) => w.length > 4).some((w) => p.name.toLowerCase().includes(w)))
  );
}

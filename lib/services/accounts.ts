import { config } from '../config';
import { mockAccounts } from '../data/mock';
import { salesforceAccounts, salesforceEnabled } from '../data/sources/salesforce';
import { warehouseAccountsWithSignals, warehouseEnabled } from '../data/sources/warehouse';
import type { Account, DataSource, SignalType } from '../data/types';

/** How much each signal type predicts a meeting. Tune with real conversion data. */
export const SIGNAL_WEIGHTS: Record<SignalType, number> = {
  'usage-spike': 1.0,
  'website-visits': 0.9,
  funding: 0.85,
  'free-tier-team-growth': 0.85,
  'competitor-on-stack': 0.75,
  'renewal-window': 0.75,
  'new-exec': 0.7,
  'hiring-frontend': 0.6,
  'tech-change': 0.6,
  intent: 0.55,
  'docs-visits': 0.5,
};

const HALF_LIFE_DAYS = 14;

export async function getAccounts(): Promise<{ accounts: Account[]; source: DataSource }> {
  if (warehouseEnabled()) {
    try {
      return { accounts: await warehouseAccountsWithSignals(config.rep.email), source: 'warehouse' };
    } catch (e) {
      console.warn('[accounts] warehouse failed', e);
    }
  }
  if (salesforceEnabled()) {
    try {
      // Without warehouse signals SFDC alone can't rank well, but staleness still helps.
      return { accounts: await salesforceAccounts(config.rep.email), source: 'salesforce' };
    } catch (e) {
      console.warn('[accounts] salesforce failed', e);
    }
  }
  return { accounts: mockAccounts, source: 'warehouse' };
}

export interface ScoredAccount {
  account: Account;
  score: number;
  reasons: string[];
  topSignal?: Account['signals'][number];
}

export function scoreAccount(account: Account, now = new Date()): ScoredAccount {
  const reasons: string[] = [];
  let score = 0;
  const signals = [...account.signals].sort((a, b) => b.strength * SIGNAL_WEIGHTS[b.type] - a.strength * SIGNAL_WEIGHTS[a.type]);

  for (const s of signals) {
    const ageDays = (now.getTime() - new Date(s.observedAt).getTime()) / 86_400_000;
    const decay = Math.pow(0.5, Math.max(0, ageDays) / HALF_LIFE_DAYS);
    const contribution = SIGNAL_WEIGHTS[s.type] * s.strength * decay * 10;
    score += contribution;
    reasons.push(`${s.type}: ${s.detail} (+${contribution.toFixed(1)})`);
  }

  // Multi-signal accounts convert better than any single signal.
  if (signals.length >= 2) {
    score *= 1 + 0.1 * (signals.length - 1);
    reasons.push(`stacked signals x${signals.length}`);
  }
  // Untouched for 30+ days and no open opp → whitespace worth a fresh touch.
  const daysSinceTouch = account.lastTouch ? (now.getTime() - new Date(account.lastTouch).getTime()) / 86_400_000 : 999;
  if (daysSinceTouch > 30 && !account.openOpportunity) {
    score += 2;
    reasons.push(`no touch in ${Math.round(daysSinceTouch)}d`);
  }
  // Touched in the last 7 days: don't double-tap.
  if (daysSinceTouch < 7) {
    score *= 0.6;
    reasons.push('touched in last 7d (deprioritized)');
  }
  if (account.contacts.length === 0) reasons.push('needs contact discovery');

  return { account, score: Math.round(score * 10) / 10, reasons, topSignal: signals[0] };
}

export async function topAccounts(limit = 5) {
  const { accounts, source } = await getAccounts();
  const ranked = accounts.map((a) => scoreAccount(a)).sort((a, b) => b.score - a.score);
  return { source, ranked: ranked.slice(0, limit) };
}

export async function findAccount(nameOrId: string) {
  const { accounts } = await getAccounts();
  const q = nameOrId.toLowerCase();
  return accounts.find((a) => a.id.toLowerCase() === q || a.name.toLowerCase().includes(q) || a.domain.toLowerCase().includes(q));
}

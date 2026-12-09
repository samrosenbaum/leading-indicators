import type { Indicator } from './data/types';

export const money = (n: number) =>
  n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(n % 1_000_000 ? 1 : 0)}M` : n >= 1000 ? `$${Math.round(n / 1000)}K` : `$${Math.round(n)}`;
export const pct = (n: number) => `${Math.round(n * 100)}%`;
const num = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Format a value in an indicator's unit. */
export function fmt(i: Pick<Indicator, 'unit'>, n: number) {
  if (i.unit === 'usd') return money(n);
  if (i.unit === 'pct') return pct(n);
  return num(n);
}

export const paceLabel = (p: string) => p.replace('-', ' ');

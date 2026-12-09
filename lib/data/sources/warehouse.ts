import { config } from '../../config';
import type { Account } from '../types';

export const warehouseEnabled = () => Boolean(config.warehouse.signalsUrl);

/**
 * Signals come from the warehouse (usage, intent, web visits, enrichment).
 * MVP contract: an HTTP endpoint (e.g. a saved query behind a small API, or a
 * Hex/Census export) that returns `Account[]` for a rep. Swap for a direct
 * Snowflake/BigQuery client once the query is stable.
 */
export async function warehouseAccountsWithSignals(repEmail: string): Promise<Account[]> {
  const url = new URL(config.warehouse.signalsUrl!);
  url.searchParams.set('owner', repEmail);
  const res = await fetch(url, {
    headers: config.warehouse.token ? { Authorization: `Bearer ${config.warehouse.token}` } : {},
  });
  if (!res.ok) throw new Error(`Warehouse signals failed: ${res.status}`);
  return (await res.json()) as Account[];
}

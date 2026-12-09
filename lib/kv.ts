import { config } from './config';

/**
 * Tiny KV wrapper. Uses Upstash Redis REST (what Vercel Marketplace KV provisions)
 * when configured, otherwise an in-memory map (fine for local dev only, since
 * serverless instances don't share memory).
 */
const memory = new Map<string, string>();

async function redis(command: (string | number)[]) {
  const res = await fetch(config.kv.url!, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.kv.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
  });
  if (!res.ok) throw new Error(`KV ${command[0]} failed: ${res.status}`);
  return (await res.json()) as { result: unknown };
}

export const kv = {
  async get<T>(key: string): Promise<T | undefined> {
    if (config.kv.url && config.kv.token) {
      const { result } = await redis(['GET', key]);
      return typeof result === 'string' ? (JSON.parse(result) as T) : undefined;
    }
    const value = memory.get(key);
    return value ? (JSON.parse(value) as T) : undefined;
  },
  async set(key: string, value: unknown, ttlSeconds?: number) {
    const serialized = JSON.stringify(value);
    if (config.kv.url && config.kv.token) {
      await redis(ttlSeconds ? ['SET', key, serialized, 'EX', ttlSeconds] : ['SET', key, serialized]);
      return;
    }
    memory.set(key, serialized);
  },
  async del(key: string) {
    if (config.kv.url && config.kv.token) {
      await redis(['DEL', key]);
      return;
    }
    memory.delete(key);
  },
};

import { getPendingChannel, postKickoffIfPending } from '@/lib/slack';

/** Demo helper: pretend the prospect joined a (mock) shared channel. */
export async function POST(request: Request) {
  const { channelId } = (await request.json()) as { channelId: string };
  const pending = await getPendingChannel(channelId);
  if (!pending) return Response.json({ error: 'unknown channel' }, { status: 404 });
  if (!pending.mock) return Response.json({ error: 'only mock channels can be simulated' }, { status: 400 });
  return Response.json(await postKickoffIfPending(channelId, 'U_PROSPECT'));
}

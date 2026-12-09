import { after } from 'next/server';
import { postKickoffIfPending, verifySlackSignature } from '@/lib/slack';

/**
 * Slack Events API endpoint. Subscribe the app to:
 *   - member_joined_channel        (prospect joins the shared channel)
 *   - shared_channel_invite_accepted (Slack Connect invite accepted)
 * When either fires for a channel we created, post the queued kickoff as the rep.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  const body = JSON.parse(raw) as {
    type: string;
    challenge?: string;
    event?: { type: string; channel?: string | { id: string }; user?: string; accepting_user?: { id: string } };
  };

  if (body.type === 'url_verification') return Response.json({ challenge: body.challenge });

  if (!verifySlackSignature(raw, request.headers.get('x-slack-request-timestamp'), request.headers.get('x-slack-signature'))) {
    return new Response('invalid signature', { status: 401 });
  }

  const event = body.event;
  if (event && (event.type === 'member_joined_channel' || event.type === 'shared_channel_invite_accepted')) {
    const channelId = typeof event.channel === 'string' ? event.channel : event.channel?.id;
    const userId = event.user ?? event.accepting_user?.id;
    if (channelId) {
      // Ack Slack within 3s; do the work after the response.
      after(async () => {
        // Brief pause so the prospect's client has the channel open when we post.
        await new Promise((r) => setTimeout(r, 4000));
        await postKickoffIfPending(channelId, userId).catch((e) => console.error('[slack] kickoff failed', e));
      });
    }
  }
  return new Response('ok');
}

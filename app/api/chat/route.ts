import { createAgentUIStreamResponse } from 'ai';
import { createLeadingIndicatorsAgent } from '@/lib/agent';

export const maxDuration = 300;

export async function POST(request: Request) {
  const { messages } = await request.json();
  const agent = await createLeadingIndicatorsAgent();
  return createAgentUIStreamResponse({ agent, uiMessages: messages, abortSignal: request.signal });
}

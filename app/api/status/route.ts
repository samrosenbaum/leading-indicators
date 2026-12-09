import { integrationStatus } from '@/lib/config';
import { llmAvailable } from '@/lib/llm';

export function GET() {
  return Response.json({ llm: llmAvailable(), ...integrationStatus() });
}

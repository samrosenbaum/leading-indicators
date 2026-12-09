import { getPlays } from '@/lib/services/plays';

export const dynamic = 'force-dynamic';

export async function GET() {
  return Response.json(await getPlays());
}

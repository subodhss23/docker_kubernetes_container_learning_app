import { clearSession } from '@/lib/auth';
import { sameOrigin } from '@/lib/http';

export async function POST(request) {
  if (!sameOrigin(request)) return Response.json({ error: 'Cross-origin request rejected.' }, { status: 403 });
  await clearSession();
  return Response.json({ ok: true });
}

export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { apiFetch, ApiError } from '@/lib/server/api-client';
import { getServerSession } from '@/lib/server/session';
import type { WhoAmI } from '@arth/shared';

export async function GET() {
  const session = await getServerSession();
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  try {
    const me = await apiFetch<WhoAmI>('/whoami', {}, {
      tenantId: session.tenantId,
      userId:   session.userId,
    });
    return NextResponse.json(me);
  } catch (err) {
    const status = err instanceof ApiError ? err.status : 502;
    return NextResponse.json({ error: 'upstream_error', status }, { status });
  }
}

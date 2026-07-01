import { NextResponse } from 'next/server';
import { apiFetch, ApiError } from '@/lib/server/api-client';
import { getServerSession } from '@/lib/server/session';

export async function GET() {
  const session = await getServerSession();
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  try {
    const data = await apiFetch<unknown>('/portfolio/stages', {}, {
      tenantId: session.tenantId,
      userId:   session.userId,
    });
    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof ApiError && e.status !== 503) {
      return NextResponse.json({ error: 'upstream_error', status: e.status }, { status: e.status });
    }
    return NextResponse.json({ status: 200, data: [] });
  }
}

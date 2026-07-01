import { NextRequest, NextResponse } from 'next/server';
import { proxyToApi } from '@/lib/server/proxy';
import { getServerSession } from '@/lib/server/session';

export async function GET(req: NextRequest, { params }: { params: { documentId: string } }) {
  const session = await getServerSession();
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  // Forward the ?upload_id=... query through to the API.
  return proxyToApi(req, `/irl/internal-working/${params.documentId}/upload/scan-status${req.nextUrl.search}`, session);
}

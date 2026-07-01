import { NextRequest, NextResponse } from 'next/server';
import { proxyToApi } from '@/lib/server/proxy';
import { getServerSession } from '@/lib/server/session';

export async function POST(req: NextRequest, { params }: { params: { documentId: string } }) {
  const session = await getServerSession();
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  return proxyToApi(req, `/irl/internal-working/${params.documentId}/upload/submit`, session);
}

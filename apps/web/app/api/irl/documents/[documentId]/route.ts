import { NextRequest, NextResponse } from 'next/server';
import { proxyToApi } from '@/lib/server/proxy';
import { getServerSession } from '@/lib/server/session';

export async function PATCH(req: NextRequest, { params }: { params: { documentId: string } }) {
  const session = await getServerSession();
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  return proxyToApi(req, `/irl/documents/${params.documentId}`, session);
}

export async function DELETE(req: NextRequest, { params }: { params: { documentId: string } }) {
  const session = await getServerSession();
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  return proxyToApi(req, `/irl/documents/${params.documentId}`, session);
}

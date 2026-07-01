import { NextRequest, NextResponse } from 'next/server';
import { proxyToApi } from '@/lib/server/proxy';
import { getServerSession } from '@/lib/server/session';

type Params = { facilityId: string; lakeId: string };

export async function GET(req: NextRequest, { params }: { params: Params }) {
  const session = await getServerSession();
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  return proxyToApi(req, `/irl/facilities/${params.facilityId}/lakes/${params.lakeId}/documents`, session);
}

export async function POST(req: NextRequest, { params }: { params: Params }) {
  const session = await getServerSession();
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  return proxyToApi(req, `/irl/facilities/${params.facilityId}/lakes/${params.lakeId}/documents/bulk`, session);
}

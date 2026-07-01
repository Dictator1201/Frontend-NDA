import { NextRequest } from 'next/server';
import { portalProxyToApi } from '@/lib/server/portal-proxy';

export async function GET(
  req: NextRequest,
  { params }: { params: { token: string } },
) {
  return portalProxyToApi(req, `/irl/portal/${params.token}`);
}

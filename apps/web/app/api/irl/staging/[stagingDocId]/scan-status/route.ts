import { NextRequest } from 'next/server';
import { portalProxyToApi } from '@/lib/server/portal-proxy';

export async function GET(req: NextRequest, { params }: { params: { stagingDocId: string } }) {
  return portalProxyToApi(req, `/irl/staging/${params.stagingDocId}/scan-status`);
}

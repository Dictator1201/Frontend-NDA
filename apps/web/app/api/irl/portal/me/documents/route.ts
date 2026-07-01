import { NextRequest } from 'next/server';
import { portalProxyToApi } from '@/lib/server/portal-proxy';

export async function GET(req: NextRequest) {
  return portalProxyToApi(req, '/irl/portal/me/documents');
}

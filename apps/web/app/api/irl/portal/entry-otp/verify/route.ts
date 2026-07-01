import { NextRequest } from 'next/server';
import { portalProxyToApi } from '@/lib/server/portal-proxy';

export async function POST(req: NextRequest) {
  return portalProxyToApi(req, '/irl/portal/entry-otp/verify');
}

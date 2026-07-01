// Portal-specific proxy — forwards the client-supplied Authorization header
// (portal JWT) directly to the backend. No server session required.
import { NextRequest, NextResponse } from 'next/server';
import { env } from './env';

export async function portalProxyToApi(
  req: NextRequest,
  apiPath: string,
): Promise<NextResponse> {
  const headers: Record<string, string> = {};

  const ct = req.headers.get('content-type');
  if (ct) headers['content-type'] = ct;

  const ua = req.headers.get('user-agent');
  if (ua) headers['user-agent'] = ua;

  const auth = req.headers.get('authorization');
  if (auth) headers['authorization'] = auth;

  // Forward the real viewer IP to the api for logging + coarse rate-limiting. CloudFront
  // sets CloudFront-Viewer-Address ("ip:port", non-forgeable — the web ALB only accepts
  // CloudFront); strip the port (lastIndexOf handles IPv6) and attach the shared proxy
  // token so the api trusts this value over its own (BFF-sourced) XFF.
  const viewerAddr = req.headers.get('cloudfront-viewer-address');
  if (viewerAddr && env.INTERNAL_PROXY_TOKEN) {
    headers['x-portal-client-ip'] = viewerAddr.slice(0, viewerAddr.lastIndexOf(':')) || viewerAddr;
    headers['x-internal-proxy-token'] = env.INTERNAL_PROXY_TOKEN;
  }

  const body = req.method !== 'GET' && req.method !== 'HEAD'
    ? await req.text().catch(() => undefined)
    : undefined;

  let res: Response;
  try {
    res = await fetch(`${env.API_BASE_URL}${apiPath}`, {
      method: req.method,
      headers,
      body,
      cache: 'no-store',
    });
  } catch {
    return NextResponse.json({ error: 'upstream_unavailable' }, { status: 503 });
  }

  const resBody = await res.text();
  const out = new NextResponse(resBody, { status: res.status });
  out.headers.set('content-type', res.headers.get('content-type') ?? 'application/json');
  return out;
}

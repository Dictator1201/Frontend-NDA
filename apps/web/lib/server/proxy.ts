// Generic BFF proxy helpers.
// proxyToApi  — forwards to Fastify (apps/api) for data routes.
// proxyToUam  — forwards directly to UAM for auth routes (UAM is the source of truth;
//               Fastify auth routes are 100% passthrough so we skip the hop).
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { env } from './env';

async function buildProxyRequest(
  req: NextRequest,
  // Server-side verified identity — NEVER sourced from the client.
  // Callers must derive this from getServerSession(), not from request headers.
  identity?: { tenantId: string; userId: string },
): Promise<{ headers: Record<string, string>; body: string | undefined }> {
  const jar = cookies();
  const access = jar.get('access_token')?.value;
  const csrf   = jar.get('csrf_token')?.value;

  const headers: Record<string, string> = {};

  const cookieStr = [
    access ? `access_token=${access}` : null,
    csrf   ? `csrf_token=${csrf}`     : null,
  ].filter(Boolean).join('; ');
  if (cookieStr) headers.cookie = cookieStr;

  if (csrf && req.method !== 'GET' && req.method !== 'HEAD') {
    headers['x-csrf-token'] = csrf;
  }

  // Inject identity from server-verified session (replicates what the Lambda Authorizer
  // does in production — client-supplied X-Tenant-Id/X-User-Id are never forwarded).
  if (identity) {
    headers['x-tenant-id'] = identity.tenantId;
    headers['x-user-id']   = identity.userId;
  }

  const ct = req.headers.get('content-type');
  if (ct) headers['content-type'] = ct;

  const ua = req.headers.get('user-agent');
  if (ua) headers['user-agent'] = ua;

  let body: string | undefined;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    body = await req.text().catch(() => undefined);
  }

  return { headers, body };
}

async function doProxy(url: string, req: NextRequest, headers: Record<string, string>, body: string | undefined): Promise<NextResponse> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: req.method,
      headers,
      body: body ?? undefined,
      cache: 'no-store',
    });
  } catch {
    return NextResponse.json({ error: 'upstream_unavailable' }, { status: 503 });
  }

  const resBody = await res.text();
  const out = new NextResponse(resBody, { status: res.status });
  out.headers.set('content-type', res.headers.get('content-type') ?? 'application/json');

  for (const [k, v] of res.headers.entries()) {
    if (k.toLowerCase() === 'set-cookie') out.headers.append('set-cookie', v);
  }

  return out;
}

// Proxy to UAM directly. Pass `identity` (from getServerSession) for authenticated
// routes so UAM receives verified X-Tenant-Id / X-User-Id headers.
export async function proxyToUam(
  req: NextRequest,
  uamPath: string,
  identity?: { tenantId: string; userId: string },
): Promise<NextResponse> {
  const { headers, body } = await buildProxyRequest(req, identity);
  return doProxy(`${env.UAM_BASE_URL}${uamPath}`, req, headers, body);
}

export async function proxyToApi(
  req: NextRequest,
  apiPath: string,
  identity?: { tenantId: string; userId: string },
): Promise<NextResponse> {
  const { headers, body } = await buildProxyRequest(req, identity);
  return doProxy(`${env.API_BASE_URL}${apiPath}`, req, headers, body);
}

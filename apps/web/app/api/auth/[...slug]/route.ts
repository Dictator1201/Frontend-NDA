import { NextRequest, NextResponse } from 'next/server';
import { proxyToUam } from '@/lib/server/proxy';
import { getServerSession } from '@/lib/server/session';

// Pre-authentication endpoints — no session cookie exists yet.
const PRE_AUTH = new Set(['send-otp', 'verify-otp']);

// Explicit UAM path mapping — unknown slugs are rejected (no open passthrough).
const PATH_MAP: Record<string, string> = {
  'send-otp':   '/auth/otp/request',
  'verify-otp': '/auth/otp/verify',
  'me':         '/auth/me',
  'refresh':    '/auth/refresh',
  'logout':     '/auth/logout',
  'sessions':   '/auth/sessions',
};

// Additional sub-path segments must be safe (UUIDs / alphanumeric slugs only).
const SAFE_SEGMENT = /^[A-Za-z0-9-]+$/;

async function handler(req: NextRequest, { params }: { params: { slug: string[] } }) {
  const [base, ...rest] = params.slug;

  const uamBase = PATH_MAP[base];
  if (!uamBase) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  for (const seg of rest) {
    if (!SAFE_SEGMENT.test(seg)) {
      return NextResponse.json({ error: 'bad_request' }, { status: 400 });
    }
  }

  const uamPath = rest.length ? `${uamBase}/${rest.join('/')}` : uamBase;
  const qs = req.nextUrl.search;

  // Pre-auth routes have no session yet — forward cookies only.
  if (PRE_AUTH.has(base)) {
    return proxyToUam(req, `${uamPath}${qs}`);
  }

  // All other auth routes require a verified session so UAM gets correct tenant context.
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  // Session revocation (DELETE/POST on /auth/sessions or /auth/sessions/:id) is
  // restricted to tenant admins. Group admins can view sessions but not revoke them.
  if (base === 'sessions' && !['GET'].includes(req.method)) {
    if (!session.isTenantAdmin) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    }
  }

  return proxyToUam(req, `${uamPath}${qs}`, {
    tenantId: session.tenantId,
    userId:   session.userId,
  });
}

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };

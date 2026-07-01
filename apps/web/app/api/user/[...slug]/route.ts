import { NextRequest, NextResponse } from 'next/server';
import { proxyToUam } from '@/lib/server/proxy';
import { getServerSession } from '@/lib/server/session';

// Only alphanumeric, hyphens, and underscores — blocks path traversal and encoded slashes.
const SAFE_SEGMENT = /^[A-Za-z0-9_-]+$/;

async function handler(req: NextRequest, { params }: { params: { slug: string[] } }) {
  const session = await getServerSession();
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  for (const seg of params.slug) {
    if (!SAFE_SEGMENT.test(seg)) {
      return NextResponse.json({ error: 'bad_request' }, { status: 400 });
    }
  }

  const uamPath = '/user/' + params.slug.join('/');
  const qs = req.nextUrl.search;
  return proxyToUam(req, `${uamPath}${qs}`, {
    tenantId: session.tenantId,
    userId:   session.userId,
  });
}

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };

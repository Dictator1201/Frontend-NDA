import { type NextRequest, NextResponse } from 'next/server';

const MAX_BODY_BYTES = 4096;
const RATE_LIMIT = 20;
const RATE_WINDOW_MS = 60_000;

// In-memory rate limiter: ip → { count, windowStart }
const ipCounts = new Map<string, { count: number; windowStart: number }>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = ipCounts.get(ip);
  if (!entry || now - entry.windowStart > RATE_WINDOW_MS) {
    ipCounts.set(ip, { count: 1, windowStart: now });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_LIMIT;
}

// Receives fire-and-forget frontend events and writes them to stdout as
// structured JSON — same CloudWatch log stream as the Fastify/pino backend.
export async function POST(req: NextRequest) {
  const contentLength = Number(req.headers.get('content-length') ?? 0);
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'payload_too_large' }, { status: 413 });
  }

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim()
    ?? req.headers.get('x-real-ip')
    ?? 'unknown';

  if (isRateLimited(ip)) {
    return NextResponse.json({ error: 'too_many_requests' }, { status: 429 });
  }

  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY_BYTES) {
      return NextResponse.json({ error: 'payload_too_large' }, { status: 413 });
    }

    const body = JSON.parse(raw) as Record<string, unknown>;
    const { action, level = 'info', ...rest } = body;

    if (!action || typeof action !== 'string') {
      return NextResponse.json({ error: 'missing_action' }, { status: 400 });
    }

    process.stdout.write(
      JSON.stringify({
        time:    new Date().toISOString(),
        level,
        module:  'irl-web',
        source:  'frontend',
        action,
        ...rest,
      }) + '\n',
    );

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  }
}

import { NextResponse, type NextRequest } from 'next/server';

// ── Login removed for this deployment ────────────────────────────────────────
// The auth gate is disabled so the app is reachable without signing in.
// (The original gate redirected any unauthenticated request to /login.)

export function middleware(_req: NextRequest) {
  return NextResponse.next();
}

export const config = {
  // Skip API routes, Next internals, and any path with a file extension (static assets).
  matcher: ['/((?!api|_next|.*\\..*).*)'],
};

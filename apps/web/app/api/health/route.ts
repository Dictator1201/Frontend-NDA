// Liveness endpoint for the ALB target-group health check — no auth, no upstream call.
import { NextResponse } from 'next/server';

export function GET() {
  return NextResponse.json({ status: 'ok' });
}

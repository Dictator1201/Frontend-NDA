import { NextRequest, NextResponse } from 'next/server';
import { facilitiesFor } from '@/lib/server/mock-portfolio';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  return NextResponse.json({ status: 200, response: facilitiesFor(params.id) });
}

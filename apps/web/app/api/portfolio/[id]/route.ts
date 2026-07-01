import { NextRequest, NextResponse } from 'next/server';
import { findCompany } from '@/lib/server/mock-portfolio';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const company = findCompany(params.id);
  if (!company) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  return NextResponse.json({ status: 200, response: company });
}

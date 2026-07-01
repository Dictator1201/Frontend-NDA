import { NextRequest, NextResponse } from 'next/server';
import { allCompanies } from '@/lib/server/mock-portfolio';

// Demo deployment: serve deterministic mock companies (no backend).
const PAGE_SIZE = 12;

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const page = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10) || 1);
  const search = (searchParams.get('search') ?? '').trim().toLowerCase();
  const stage = (searchParams.get('stage') ?? '').trim().toLowerCase();

  let list = allCompanies();
  if (search) {
    list = list.filter((c) =>
      c.name.toLowerCase().includes(search) ||
      (c.sector ?? '').toLowerCase().includes(search) ||
      (c.geography ?? '').toLowerCase().includes(search),
    );
  }
  if (stage) list = list.filter((c) => (c.stage ?? '').toLowerCase() === stage);

  const count = list.length;
  const start = (page - 1) * PAGE_SIZE;
  const results = list.slice(start, start + PAGE_SIZE);
  const next = start + PAGE_SIZE < count;

  return NextResponse.json({ status: 200, response: { results, count, next } });
}

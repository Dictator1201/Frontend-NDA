import { NextRequest, NextResponse } from 'next/server';
import {
  allNdas, ndaDetail, ndaSummary, ndaKanban, ndaEnums, ndaTemplates,
  generalDocuments, jurisdictionsList, fundEntitiesList, companyNames, DUMMY_PDF_URL,
} from '@/lib/server/mock-nda';

// Demo deployment: serve deterministic mock NDA data (no backend). One catch-all
// handler routes every /api/nda/* path to the matching mock.
const ok = (response: unknown) => NextResponse.json({ status: 200, response });

async function handler(req: NextRequest, { params }: { params: { slug: string[] } }) {
  const slug = params.slug ?? [];
  const sp = req.nextUrl.searchParams;
  const [a, b, c] = slug;

  // /nda/ndas  (list)
  if (a === 'ndas' && slug.length === 1) {
    const search = (sp.get('search') ?? '').toLowerCase();
    const status = sp.get('status') ?? '';
    let list = allNdas();
    if (search) list = list.filter((n) => (n.company_name ?? n.title ?? '').toLowerCase().includes(search));
    if (status) list = list.filter((n) => n.status === status);
    return ok({ data: list, count: list.length, page: 1, pageSize: list.length });
  }

  // /nda/ndas/{id}  (detail / delete)
  if (a === 'ndas' && b && slug.length === 2) {
    if (req.method === 'DELETE') return ok({ ok: true });
    const detail = ndaDetail(Number(b));
    return detail ? ok(detail) : NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  // /nda/ndas/{id}/{action}  (recall / resend / extend / upload-signed)
  if (a === 'ndas' && b && c) return ok({ ok: true });

  if (a === 'kanban' && b === 'summary') return ok(ndaSummary());
  if (a === 'kanban' && b === 'all') return ok(ndaKanban((sp.get('search') ?? '').toLowerCase()));

  if (a === 'enums') return ok(ndaEnums());
  if (a === 'jurisdictions') return ok(jurisdictionsList());
  if (a === 'fund-manager-entities') return ok(fundEntitiesList());
  if (a === 'company-names') return ok(companyNames());

  if (a === 'templates' && slug.length === 1) {
    if (req.method === 'POST') return ok({ ok: true });
    return ok(ndaTemplates());
  }
  if (a === 'templates' && b === 'upload-start') return ok({ url: DUMMY_PDF_URL, key: 'templates/mock.pdf' });

  if (a === 'general-documents') {
    if (req.method === 'POST') return ok({ ok: true });
    return ok(generalDocuments());
  }

  if (a === 'documents' && c === 'signed-url') return ok({ url: DUMMY_PDF_URL });
  if (a === 'uploads' && b === 'start') return ok({ url: DUMMY_PDF_URL, key: 'nda/mock.pdf', fields: {} });

  return ok(null);
}

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };

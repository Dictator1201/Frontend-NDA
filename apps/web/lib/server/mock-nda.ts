// Mock NDA data for the login-free demo deployment.
// Deterministic (fixed seed + fixed base date) so the list, board, summary and
// detail views all agree across requests.

export type NdaRow = {
  id: number;
  status: string;
  title: string | null;
  company_name: string | null;
  nda_type: string | null;
  jurisdiction: string | null;
  fund_manager_entity: string | null;
  zoho_request_id: string | null;
  date_till_signed: string | null;
  last_status_at: string | null;
  created_at: string | null;
};

export const DUMMY_PDF_URL =
  'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf';

const STATUSES = ['in_progress', 'completed', 'declined', 'expired', 'recalled'];
const NDA_TYPES = ['oneway', 'mutual', 'coinvesting', 'counterparty'];
const JURISDICTIONS = ['India', 'Singapore', 'USA - Delaware', 'United Kingdom', 'UAE (DIFC)', 'Netherlands'];
const FUND_ENTITIES = ['Stride Ventures Fund II', 'Stride Ventures Fund III', 'Stride Green Fund'];
const COMPANIES = [
  'Nova Labs', 'Aeon Systems', 'Vertex Technologies', 'Lumen Analytics', 'Quanta Networks',
  'Zephyr Robotics', 'Orbit Capital', 'Helix Health', 'Cinder Bio', 'Aster Energy',
  'Kairos Logistics', 'Nimbus Financial', 'Fathom Cloud', 'Cobalt AI', 'Pinnacle Dynamics',
  'Ember Ventures', 'Strata Foods', 'Vanta Mobility', 'Meridian Security', 'Halcyon Retail',
  'Boreal Labs', 'Cascade Systems', 'Onyx Analytics', 'Terra Networks', 'Solace Health',
  'Axiom Capital', 'Flux Energy', 'Cortex AI', 'Nexus Financial', 'Verdant Foods',
];
const FIRST = ['Aarav', 'Priya', 'Rahul', 'Sana', 'Vikram', 'Neha', 'Arjun', 'Isha', 'Karan', 'Meera'];
const LAST = ['Sharma', 'Patel', 'Menon', 'Rao', 'Gupta', 'Iyer', 'Nair', 'Khan', 'Bose', 'Reddy'];

const BASE = Date.parse('2026-06-20T00:00:00Z');
const DAY = 86_400_000;

function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');

let CACHE: NdaRow[] | null = null;

export function allNdas(): NdaRow[] {
  if (CACHE) return CACHE;
  const rnd = mulberry32(987654);
  const pick = <T>(a: T[]): T => a[Math.floor(rnd() * a.length)];
  const rows: NdaRow[] = [];
  for (let i = 0; i < COMPANIES.length; i++) {
    const status = pick(STATUSES);
    const created = new Date(BASE - (Math.floor(rnd() * 120) + 4) * DAY);
    const last = new Date(created.getTime() + (Math.floor(rnd() * 10) + 1) * DAY);
    const till = new Date(created.getTime() + 14 * DAY);
    const active = status === 'in_progress' || status === 'completed';
    rows.push({
      id: i + 1,
      status,
      title: null,
      company_name: COMPANIES[i],
      nda_type: pick(NDA_TYPES),
      jurisdiction: pick(JURISDICTIONS),
      fund_manager_entity: pick(FUND_ENTITIES),
      zoho_request_id: active ? `ZS-${100000 + i}` : null,
      date_till_signed: till.toISOString(),
      last_status_at: last.toISOString(),
      created_at: created.toISOString(),
    });
  }
  CACHE = rows;
  return rows;
}

export function ndaSummary(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of STATUSES) out[s] = 0;
  for (const n of allNdas()) out[n.status] = (out[n.status] ?? 0) + 1;
  return out;
}

export function ndaKanban(search = ''): Record<string, { data: NdaRow[] }> {
  const q = search.toLowerCase();
  const out: Record<string, { data: NdaRow[] }> = {};
  for (const s of STATUSES) out[s] = { data: [] };
  for (const n of allNdas()) {
    if (q && !(n.company_name ?? n.title ?? '').toLowerCase().includes(q)) continue;
    out[n.status].data.push(n);
  }
  return out;
}

export function ndaDetail(id: number) {
  const n = allNdas().find((r) => r.id === id);
  if (!n) return null;
  const rnd = mulberry32(id * 7 + 3);
  const pick = <T>(a: T[]): T => a[Math.floor(rnd() * a.length)];
  const co = slugify(n.company_name ?? 'company');
  const nRec = 1 + Math.floor(rnd() * 2);
  const signed = n.status === 'completed';
  const recipients = Array.from({ length: nRec }, (_, i) => {
    const fn = pick(FIRST);
    const ln = pick(LAST);
    return {
      id: i + 1,
      name: `${fn} ${ln}`,
      email: `${fn.toLowerCase()}.${ln.toLowerCase()}@${co}.com`,
      type: 'counterparty',
      side: i === 0 ? 'disclosing' : 'receiving',
      status: signed ? 'signed' : n.status === 'declined' ? 'declined' : 'pending',
      signed_at: signed ? n.last_status_at : null,
    };
  });
  const documents = signed
    ? [
        { id: id * 10 + 1, kind: 'signed_nda', created_at: n.last_status_at! },
        { id: id * 10 + 2, kind: 'completion_certificate', created_at: n.last_status_at! },
      ]
    : [{ id: id * 10 + 1, kind: 'original_nda', created_at: n.created_at! }];
  const events = [
    { id: 1, received_at: n.created_at!, payload: { requests: { request_status: 'sent' } } },
    ...(n.status === 'completed'
      ? [{ id: 2, received_at: n.last_status_at!, payload: { requests: { request_status: 'completed' } } }]
      : []),
    ...(n.status === 'declined'
      ? [{ id: 2, received_at: n.last_status_at!, payload: { requests: { request_status: 'declined' } } }]
      : []),
  ];
  return {
    ...n,
    obligations: `Standard mutual confidentiality obligations for ${n.company_name}, surviving 24 months from the effective date.`,
    recipients,
    documents,
    events,
  };
}

export function ndaEnums() {
  return {
    jurisdictions: JURISDICTIONS.map((name, i) => ({ id: i + 1, name })),
    fundManagerEntities: FUND_ENTITIES.map((name, i) => ({ id: i + 1, name })),
    statuses: STATUSES,
    ndaTypes: NDA_TYPES,
  };
}

export const jurisdictionsList = () => JURISDICTIONS.map((name, i) => ({ id: i + 1, name }));
export const fundEntitiesList = () => FUND_ENTITIES.map((name, i) => ({ id: i + 1, name }));
export const companyNames = () => COMPANIES.slice();

export function ndaTemplates() {
  const cats = ['disclosing', 'mutual', 'receiving', 'triparty'];
  const names = [
    'Mutual NDA — Standard', 'One-way NDA — Disclosing', 'Co-investment NDA',
    'Counterparty NDA — Receiving', 'Syndication NDA', 'Tripartite NDA — Advisors',
    'Portfolio Diligence NDA', 'Fund III — Standard Mutual', 'Vendor NDA — Receiving',
  ];
  return names.map((name, i) => ({
    id: i + 1,
    name,
    fund_manager_entity: FUND_ENTITIES[i % FUND_ENTITIES.length],
    category: cats[i % cats.length],
    is_syndication: name.toLowerCase().includes('syndication'),
    s3_key: `templates/${slugify(name)}.pdf`,
    created_at: new Date(BASE - (i + 1) * 3 * DAY).toISOString(),
  }));
}

export function generalDocuments(): NdaRow[] {
  const titles = [
    'Fund III — Side Letter', 'LP Consent — Amendment 2', 'Advisory Agreement — Redline',
    'Board Consent — Q2', 'Subscription Docs — Cohort A', 'Fee Waiver Letter',
  ];
  return titles.map((title, i) => {
    const created = new Date(BASE - (i * 6 + 3) * DAY);
    const last = new Date(created.getTime() + 2 * DAY);
    return {
      id: 1001 + i,
      status: i % 3 === 0 ? 'in_progress' : 'completed',
      title,
      company_name: null,
      nda_type: null,
      jurisdiction: JURISDICTIONS[i % JURISDICTIONS.length],
      fund_manager_entity: FUND_ENTITIES[i % FUND_ENTITIES.length],
      zoho_request_id: `ZS-${200000 + i}`,
      date_till_signed: null,
      last_status_at: last.toISOString(),
      created_at: created.toISOString(),
    };
  });
}

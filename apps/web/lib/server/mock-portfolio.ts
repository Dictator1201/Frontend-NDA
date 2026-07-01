// Mock portfolio data for the login-free demo deployment.
// Deterministic (fixed seed) so the list and the detail/facilities views stay
// consistent across requests — the same company id always returns the same data.

export type MockCompany = {
  id: string;
  name: string;
  stage: string | null;
  sector: string | null;
  geography: string | null;
  website: string | null;
  description: string;
  founded_year: number | null;
};

export type MockFacility = {
  id: string;
  region: string | null;
  stage: string | null;
  status: string | null;
};

function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PREFIX = ['Nova', 'Aeon', 'Vertex', 'Lumen', 'Quanta', 'Zephyr', 'Orbit', 'Helix', 'Cinder', 'Aster', 'Kairos', 'Nimbus', 'Fathom', 'Cobalt', 'Pinnacle', 'Ember', 'Strata', 'Vanta', 'Meridian', 'Halcyon', 'Boreal', 'Cascade', 'Onyx', 'Terra', 'Solace', 'Axiom', 'Flux', 'Cortex', 'Nexus', 'Verdant'];
const SUFFIX = ['Labs', 'Systems', 'Technologies', 'Analytics', 'Networks', 'Robotics', 'Capital', 'Health', 'Bio', 'Energy', 'Logistics', 'Financial', 'Cloud', 'AI', 'Dynamics', 'Ventures', 'Foods', 'Mobility', 'Security', 'Retail'];
const SECTORS = ['Fintech', 'SaaS', 'Healthtech', 'Climate', 'Logistics', 'AI/ML', 'Consumer', 'Deep Tech', 'Agritech', 'Edtech', 'Cybersecurity', 'Mobility', 'Biotech', 'E-commerce'];
const STAGES = ['Seed', 'Series A', 'Series B', 'Series C', 'Series D', 'Growth', 'Pre-IPO'];
const GEOS = ['Bengaluru, IN', 'Mumbai, IN', 'Delhi NCR, IN', 'Singapore', 'San Francisco, US', 'New York, US', 'London, UK', 'Berlin, DE', 'Dubai, AE', 'Austin, US', 'Toronto, CA', 'Pune, IN', 'Hyderabad, IN', 'Amsterdam, NL'];
const REGIONS = ['APAC', 'EMEA', 'North America', 'South Asia', 'Middle East'];
const FSTATUS = ['Active', 'Under Review', 'Onboarding', 'Closed'];

let CACHE: MockCompany[] | null = null;

export function allCompanies(): MockCompany[] {
  if (CACHE) return CACHE;
  const rnd = mulberry32(1234567);
  const pick = <T>(a: T[]): T => a[Math.floor(rnd() * a.length)];
  const N = 42;
  const out: MockCompany[] = [];
  const used = new Set<string>();
  for (let i = 0; i < N; i++) {
    let name = `${pick(PREFIX)} ${pick(SUFFIX)}`;
    while (used.has(name)) name = `${pick(PREFIX)} ${pick(SUFFIX)}`;
    used.add(name);
    const sector = pick(SECTORS);
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '');
    out.push({
      id: `co-${(i + 1).toString().padStart(3, '0')}`,
      name,
      stage: pick(STAGES),
      sector,
      geography: pick(GEOS),
      website: `https://${slug}.com`,
      description: `${name} is a ${sector} company building next-generation products for a global market.`,
      founded_year: 2008 + Math.floor(rnd() * 16),
    });
  }
  CACHE = out;
  return out;
}

export function findCompany(id: string): MockCompany | null {
  return allCompanies().find((c) => c.id === id) ?? null;
}

export function facilitiesFor(id: string): MockFacility[] {
  const seed = id.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const rnd = mulberry32(seed || 1);
  const pick = <T>(a: T[]): T => a[Math.floor(rnd() * a.length)];
  const n = 1 + Math.floor(rnd() * 3);
  return Array.from({ length: n }, (_, i) => ({
    id: `${id}-fac-${i + 1}`,
    region: pick(REGIONS),
    stage: pick(STAGES),
    status: pick(FSTATUS),
  }));
}

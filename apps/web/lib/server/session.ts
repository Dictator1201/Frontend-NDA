// Server-only session helpers. Use from Server Components / Route Handlers only.
import { cookies } from 'next/headers';
import type { TenantSession, Module } from '@arth/hooks';
import { env } from './env';

export interface Session {
  accessToken: string | null;
  csrfToken: string | null;
  isAuthenticated: boolean;
}

export type { TenantSession };

// ── Login removed for this deployment ────────────────────────────────────────
// getServerSession() returns a demo session unconditionally so the app shell
// renders without auth. The nav is driven by session.modules, so seed the known
// module tree.
const mkMod = (code: string, display_name: string, children: Module[] = []): Module => ({
  id: code, code, display_name, parent_id: null, children,
});
const DEMO_MODULES: Module[] = [
  mkMod('pulse', 'Pulse', [mkMod('pulse/called', 'Called'), mkMod('pulse/fundraise', 'Fundraise')]),
  mkMod('portfolio', 'Portfolio'),
  mkMod('erp', 'ERP', [
    mkMod('erp/irl', 'IRL'),
    mkMod('erp/approval-workflow', 'Approval Workflow'),
    mkMod('erp/deal-note', 'Deal Note'),
    mkMod('erp/ic', 'IC'),
  ]),
  mkMod('nda', 'NDA'),
  mkMod('notes', 'Notes'),
  mkMod('verifications', 'Verifications'),
  mkMod('tft', 'TFT'),
  mkMod('workflow', 'Workflow'),
];

export async function getServerSession(): Promise<TenantSession | null> {
  return {
    userId: 'demo-user',
    tenantId: 'demo-tenant',
    tenantSlug: 'demo',
    email: 'demo@arthstride.com',
    name: 'Demo User',
    isTenantAdmin: true,
    isGroupAdmin: true,
    permissions: ['*'],
    modules: DEMO_MODULES,
  };
}

// Lightweight token validity check via UAM introspect.
// Falls back to false (not authenticated) if the token is expired, revoked, or absent.
export async function getSession(): Promise<Session> {
  const jar = cookies();
  const accessToken = jar.get('access_token')?.value ?? null;
  const csrfToken   = jar.get('csrf_token')?.value ?? null;

  if (!accessToken) return { accessToken: null, csrfToken, isAuthenticated: false };

  try {
    const res = await fetch(`${env.UAM_BASE_URL}/auth/token/introspect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ access_token: accessToken }),
      cache: 'no-store',
    });
    if (!res.ok) return { accessToken, csrfToken, isAuthenticated: false };
    const d = await res.json();
    return { accessToken, csrfToken, isAuthenticated: d?.valid === true };
  } catch {
    return { accessToken, csrfToken, isAuthenticated: false };
  }
}

'use client';

import { createContext, useContext, useState } from 'react';

export interface Module {
  id: string;
  code: string;
  display_name: string;
  parent_id: string | null;
  children: Module[];
}

export interface TenantSession {
  userId: string;
  tenantId: string;
  tenantSlug: string;
  email: string;
  name: string;
  isTenantAdmin: boolean;
  isGroupAdmin: boolean;
  permissions: string[];
  modules: Module[];
}

interface SessionCtx {
  session: TenantSession | null;
  setSession: (s: TenantSession | null) => void;
  loading: boolean;
}

const Ctx = createContext<SessionCtx>({
  session: null,
  setSession: () => {},
  loading: false,
});

export function buildSession(d: Record<string, unknown>): TenantSession {
  return {
    userId:        d.user_id        as string,
    tenantId:      d.tenant_id      as string,
    tenantSlug:    d.tenant_slug    as string,
    email:         d.email          as string,
    name:          d.name           as string,
    isTenantAdmin: d.is_tenant_admin as boolean,
    isGroupAdmin:  d.is_group_admin  as boolean,
    permissions:   (d.permissions   as string[]) ?? [],
    modules:       (d.modules       as Module[]) ?? [],
  };
}

export function SessionProvider({
  children,
  initialSession = null,
}: {
  children: React.ReactNode;
  initialSession?: TenantSession | null;
}) {
  const [session, setSession] = useState<TenantSession | null>(initialSession);

  return (
    <Ctx.Provider value={{ session, setSession, loading: false }}>
      {children}
    </Ctx.Provider>
  );
}

export function useSession() { return useContext(Ctx); }
export function isAuth(s: TenantSession | null): boolean { return !!s?.userId; }
export function isAdmin(s: TenantSession | null): boolean { return !!s?.isTenantAdmin; }
export function isAdminOrGroup(s: TenantSession | null): boolean {
  return !!s?.isTenantAdmin || !!s?.isGroupAdmin;
}

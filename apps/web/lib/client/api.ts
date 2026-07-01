import { toLogin } from './auth-session';

function csrf(): string {
  return document.cookie.split('; ').find(r => r.startsWith('csrf_token='))?.split('=')[1] ?? '';
}

let _refreshing: Promise<boolean> | null = null;

async function tryRefresh(): Promise<boolean> {
  if (_refreshing) return _refreshing;
  _refreshing = fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' })
    .then(r => r.ok).catch(() => false).finally(() => { _refreshing = null; });
  return _refreshing;
}

async function call(
  path: string,
  { method = 'GET', body, tenantId, userId }: { method?: string; body?: unknown; tenantId?: string; userId?: string } = {},
): Promise<unknown> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (tenantId) headers['X-Tenant-ID'] = tenantId;
  if (userId) headers['X-User-ID'] = userId;
  if (!['GET', 'HEAD'].includes(method)) { const c = csrf(); if (c) headers['X-CSRF-Token'] = c; }

  const go = () => fetch(path, {
    method, headers, credentials: 'include',
    body: body != null ? JSON.stringify(body) : undefined,
  });

  let res = await go();
  if (res.status === 401 && !path.startsWith('/api/auth/')) {
    const ok = await tryRefresh();
    if (!ok) {
      toLogin();
      return {};
    }
    res = await go();
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error((data as Record<string, string>).message || (data as Record<string, string>).error || `HTTP ${res.status}`), { status: res.status, data });
  return data;
}

const BASE = '/api';

export const tenantApi = {
  auth: {
    me:      ()                       => call(`${BASE}/auth/me`),
    logout:  (tid: string, uid: string) => call(`${BASE}/auth/logout`, { method: 'POST', tenantId: tid, userId: uid }),
    refresh: ()                       => call(`${BASE}/auth/refresh`, { method: 'POST' }),
    sessions: {
      list:      (tid: string, uid: string)           => call(`${BASE}/auth/sessions`, { tenantId: tid, userId: uid }),
      revoke:    (tid: string, uid: string, sid: string) => call(`${BASE}/auth/sessions/${sid}`, { method: 'DELETE', tenantId: tid, userId: uid }),
      revokeAll: (tid: string, uid: string)           => call(`${BASE}/auth/sessions`, { method: 'DELETE', tenantId: tid, userId: uid }),
    },
  },
  modules: {
    tenantList: (tid: string, uid: string)            => call(`${BASE}/user/modules`, { tenantId: tid, userId: uid }),
    disable:    (tid: string, uid: string, code: string) => call(`${BASE}/user/modules/${code}`, { method: 'DELETE', tenantId: tid, userId: uid }),
  },
  roles: {
    list:             (tid: string, uid: string)                             => call(`${BASE}/user/roles`, { tenantId: tid, userId: uid }),
    create:           (tid: string, uid: string, b: unknown)                 => call(`${BASE}/user/roles`, { method: 'POST', body: b, tenantId: tid, userId: uid }),
    update:           (tid: string, uid: string, id: string, b: unknown)     => call(`${BASE}/user/roles/${id}`, { method: 'PATCH', body: b, tenantId: tid, userId: uid }),
    delete:           (tid: string, uid: string, id: string)                 => call(`${BASE}/user/roles/${id}`, { method: 'DELETE', tenantId: tid, userId: uid }),
    getPermissions:   (tid: string, uid: string, roleId: string)             => call(`${BASE}/user/roles/${roleId}/permissions`, { tenantId: tid, userId: uid }),
    togglePermission: (tid: string, uid: string, roleId: string, mod: string, action: string, enabled: boolean) =>
      call(`${BASE}/user/roles/${roleId}/permissions/toggle`, { method: 'POST', body: { module_code: mod, action, enabled }, tenantId: tid, userId: uid }),
  },
  users: {
    list:     (tid: string, uid: string)                          => call(`${BASE}/user/users`, { tenantId: tid, userId: uid }),
    create:   (tid: string, uid: string, b: unknown)              => call(`${BASE}/user/users`, { method: 'POST', body: b, tenantId: tid, userId: uid }),
    update:   (tid: string, uid: string, id: string, b: unknown)  => call(`${BASE}/user/users/${id}`, { method: 'PATCH', body: b, tenantId: tid, userId: uid }),
    setAdmin: (tid: string, uid: string, id: string, action: string) =>
      call(`${BASE}/user/users/${id}/set-admin`, { method: 'POST', body: { action }, tenantId: tid, userId: uid }),
    sessions: {
      list:      (tid: string, uid: string, targetId: string)                     => call(`${BASE}/user/users/${targetId}/sessions`, { tenantId: tid, userId: uid }),
      revokeAll: (tid: string, uid: string, targetId: string)                     => call(`${BASE}/user/users/${targetId}/sessions`, { method: 'DELETE', tenantId: tid, userId: uid }),
      revoke:    (tid: string, uid: string, targetId: string, sessionId: string)  => call(`${BASE}/user/users/${targetId}/sessions/${sessionId}`, { method: 'DELETE', tenantId: tid, userId: uid }),
    },
    roles: {
      list:   (tid: string, uid: string, userId: string)             => call(`${BASE}/user/users/${userId}/roles`, { tenantId: tid, userId: uid }),
      assign: (tid: string, uid: string, userId: string, roleId: string) =>
        call(`${BASE}/user/users/${userId}/roles`, { method: 'POST', body: { role_id: roleId }, tenantId: tid, userId: uid }),
      remove: (tid: string, uid: string, userId: string, roleId: string) =>
        call(`${BASE}/user/users/${userId}/roles/${roleId}`, { method: 'DELETE', tenantId: tid, userId: uid }),
    },
    grants: {
      list: (tid: string, uid: string, userId: string) => call(`${BASE}/user/users/${userId}/grants`, { tenantId: tid, userId: uid }),
    },
    permissions: {
      list: (tid: string, uid: string, userId: string) => call(`${BASE}/user/users/${userId}/permissions`, { tenantId: tid, userId: uid }),
    },
  },
  permissions: {
    list:   (tid: string, uid: string)             => call(`${BASE}/user/permissions/list`, { tenantId: tid, userId: uid }),
    grant:  (tid: string, uid: string, b: unknown) => call(`${BASE}/user/permissions/grant`, { method: 'POST', body: b, tenantId: tid, userId: uid }),
    revoke: (tid: string, uid: string, grantId: string) =>
      call(`${BASE}/user/permissions/${grantId}/revoke`, { method: 'POST', tenantId: tid, userId: uid }),
  },
  groups: {
    list:   (tid: string, uid: string)                          => call(`${BASE}/user/groups`, { tenantId: tid, userId: uid }),
    create: (tid: string, uid: string, b: unknown)              => call(`${BASE}/user/groups`, { method: 'POST', body: b, tenantId: tid, userId: uid }),
    get:    (tid: string, uid: string, id: string)              => call(`${BASE}/user/groups/${id}`, { tenantId: tid, userId: uid }),
    update: (tid: string, uid: string, id: string, b: unknown)  => call(`${BASE}/user/groups/${id}`, { method: 'PATCH', body: b, tenantId: tid, userId: uid }),
    delete: (tid: string, uid: string, id: string)              => call(`${BASE}/user/groups/${id}`, { method: 'DELETE', tenantId: tid, userId: uid }),
    members: {
      list:            (tid: string, uid: string, gid: string)                                  => call(`${BASE}/user/groups/${gid}/members`, { tenantId: tid, userId: uid }),
      add:             (tid: string, uid: string, gid: string, userId: string)                  => call(`${BASE}/user/groups/${gid}/members`, { method: 'POST', body: { user_id: userId }, tenantId: tid, userId: uid }),
      setAdmin:        (tid: string, uid: string, gid: string, mid: string, v: boolean)         => call(`${BASE}/user/groups/${gid}/members/${mid}`, { method: 'PATCH', body: { is_admin: v }, tenantId: tid, userId: uid }),
      remove:          (tid: string, uid: string, gid: string, mid: string)                     => call(`${BASE}/user/groups/${gid}/members/${mid}`, { method: 'DELETE', tenantId: tid, userId: uid }),
      assignRole:      (tid: string, uid: string, gid: string, muid: string, roleId: string)    => call(`${BASE}/user/groups/${gid}/members/${muid}/roles`, { method: 'POST', body: { role_id: roleId }, tenantId: tid, userId: uid }),
      grantPermission: (tid: string, uid: string, gid: string, muid: string, b: unknown)        => call(`${BASE}/user/groups/${gid}/members/${muid}/grants`, { method: 'POST', body: b, tenantId: tid, userId: uid }),
    },
    roles: {
      list:   (tid: string, uid: string, gid: string)                     => call(`${BASE}/user/groups/${gid}/roles`, { tenantId: tid, userId: uid }),
      assign: (tid: string, uid: string, gid: string, roleId: string)     => call(`${BASE}/user/groups/${gid}/roles`, { method: 'POST', body: { role_id: roleId }, tenantId: tid, userId: uid }),
      remove: (tid: string, uid: string, gid: string, roleId: string)     => call(`${BASE}/user/groups/${gid}/roles/${roleId}`, { method: 'DELETE', tenantId: tid, userId: uid }),
    },
  },
};

// System admin API — no tenant context required; caller must have system-level session.
export const systemApi = {
  users: {
    list:   ()                            => call(`${BASE}/system/users`),
    get:    (id: string)                  => call(`${BASE}/system/users/${id}`),
    update: (id: string, b: unknown)      => call(`${BASE}/system/users/${id}`, { method: 'PATCH', body: b }),
    delete: (id: string)                  => call(`${BASE}/system/users/${id}`, { method: 'DELETE' }),
  },
  tenants: {
    list:   ()                            => call(`${BASE}/system/tenants`),
    get:    (id: string)                  => call(`${BASE}/system/tenants/${id}`),
    create: (b: unknown)                  => call(`${BASE}/system/tenants`, { method: 'POST', body: b }),
    update: (id: string, b: unknown)      => call(`${BASE}/system/tenants/${id}`, { method: 'PATCH', body: b }),
    delete: (id: string)                  => call(`${BASE}/system/tenants/${id}`, { method: 'DELETE' }),
    users: {
      list:   (tid: string)               => call(`${BASE}/system/tenants/${tid}/users`),
      add:    (tid: string, b: unknown)   => call(`${BASE}/system/tenants/${tid}/users`, { method: 'POST', body: b }),
      remove: (tid: string, uid: string)  => call(`${BASE}/system/tenants/${tid}/users/${uid}`, { method: 'DELETE' }),
    },
    modules: {
      list:    (tid: string)              => call(`${BASE}/system/tenants/${tid}/modules`),
      enable:  (tid: string, code: string) => call(`${BASE}/system/tenants/${tid}/modules/${code}/enable`, { method: 'POST' }),
      disable: (tid: string, code: string) => call(`${BASE}/system/tenants/${tid}/modules/${code}`, { method: 'DELETE' }),
    },
    roles: {
      list:   (tid: string)              => call(`${BASE}/system/tenants/${tid}/roles`),
      create: (tid: string, b: unknown)  => call(`${BASE}/system/tenants/${tid}/roles`, { method: 'POST', body: b }),
      delete: (tid: string, id: string)  => call(`${BASE}/system/tenants/${tid}/roles/${id}`, { method: 'DELETE' }),
    },
  },
  modules: {
    list:   ()                            => call(`${BASE}/system/modules`),
    create: (b: unknown)                  => call(`${BASE}/system/modules`, { method: 'POST', body: b }),
    delete: (id: string)                  => call(`${BASE}/system/modules/${id}`, { method: 'DELETE' }),
  },
};

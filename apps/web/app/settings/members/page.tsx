'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession } from '@arth/hooks';
import { tenantApi } from '@/lib/client/api';

interface User { id: string; name?: string; email?: string; is_tenant_admin?: boolean; is_active?: boolean; }
interface Role { id: string; display_name: string; module_code?: string; module_name?: string; is_system_role?: boolean; role_id?: string; expires_at?: string; }
interface Grant { id: string; display_name?: string; grant_type?: string; expires_at?: string; reason?: string; permission_code?: string; }
interface Perm { id: string; code: string; display_name?: string; module_name?: string; }
interface Session { id: string; created_at: string; expires_at: string; ip_address?: string; user_agent?: string; }
interface PermData { allow: string[]; denied: Record<string, string[]>; roles: Role[]; direct_grants: Grant[]; }

function Avatar({ name, size = 34 }: { name?: string; size?: number }) {
  const initials = (name ?? '?').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  const colors = ['#1a2b6b', '#2563eb', '#0891b2', '#059669', '#7c3aed', '#db2777'];
  const color = colors[initials.charCodeAt(0) % colors.length];
  return <div style={{ width: size, height: size, borderRadius: size / 2, background: color, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: size * 0.35, fontWeight: 700, flexShrink: 0 }}>{initials}</div>;
}

function Badge({ label, color = '#e2e8f0', text = '#64748b' }: { label: string; color?: string; text?: string }) {
  return <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: color, color: text, textTransform: 'uppercase', letterSpacing: 0.4 }}>{label}</span>;
}

function Spinner({ small }: { small?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: small ? 8 : 24 }}>
      <div style={{ width: small ? 16 : 22, height: small ? 16 : 22, border: '2.5px solid #e2e8f0', borderTopColor: '#1a2b6b', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}

function ErrorBox({ msg }: { msg: string }) {
  if (!msg) return null;
  return <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '8px 12px', marginBottom: 10, fontSize: 12, color: '#dc2626' }}>{msg}</div>;
}

function SuccessBox({ msg }: { msg: string }) {
  if (!msg) return null;
  return <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: '8px 12px', marginBottom: 10, fontSize: 12, color: '#16a34a' }}>{msg}</div>;
}

function IconBtn({ onClick, title, danger, children }: { onClick: () => void; title?: string; danger?: boolean; children: React.ReactNode }) {
  const [hover, setHover] = useState(false);
  return (
    <button onClick={onClick} title={title} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ background: hover ? (danger ? '#fef2f2' : '#f1f5f9') : 'none', border: 'none', cursor: 'pointer', color: danger ? '#dc2626' : '#64748b', fontSize: 13, padding: '2px 6px', borderRadius: 4, lineHeight: 1 }}>
      {children}
    </button>
  );
}

const ACTION_COLOR: Record<string, { bg: string; text: string }> = {
  read:    { bg: '#eff6ff', text: '#1d4ed8' },
  create:  { bg: '#f0fdf4', text: '#16a34a' },
  update:  { bg: '#fefce8', text: '#ca8a04' },
  delete:  { bg: '#fef2f2', text: '#dc2626' },
  approve: { bg: '#fdf4ff', text: '#9333ea' },
};

function ActionChip({ action }: { action: string }) {
  const c = ACTION_COLOR[action] ?? { bg: '#f1f5f9', text: '#64748b' };
  return <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 10, background: c.bg, color: c.text, textTransform: 'uppercase', letterSpacing: 0.3 }}>{action}</span>;
}

function groupPermsByModule(allowList: string[]) {
  const groups: Record<string, string[]> = {};
  for (const code of allowList) {
    const dot = code.indexOf('.');
    const module = dot === -1 ? 'general' : code.slice(0, dot);
    const action = dot === -1 ? code : code.slice(dot + 1);
    if (!groups[module]) groups[module] = [];
    groups[module].push(action);
  }
  return groups;
}

function RolesTab({ userId, tid, uid, isTenantAdmin, roles, onRefresh }: { userId: string; tid: string; uid: string; isTenantAdmin: boolean; roles: Role[]; onRefresh: () => void }) {
  const [allRoles, setAllRoles] = useState<Role[]>([]);
  const [selRole, setSelRole] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isTenantAdmin) return;
    (tenantApi.roles.list(tid, uid) as Promise<{ data?: Role[] }>)
      .then(r => setAllRoles((r.data ?? []).filter(role => !role.is_system_role)))
      .catch(() => {});
  }, [isTenantAdmin, tid, uid]);

  // roles[].id is the user_role assignment UUID; roles[].role_id is the role's own UUID.
  // We need role UUIDs to cross-reference against allRoles (which uses role UUIDs as .id).
  const assignedIds = new Set(roles.map(r => r.role_id ?? r.id));
  const available = allRoles.filter(r => !assignedIds.has(r.id));

  const assign = async () => {
    if (!selRole) return;
    setAssigning(true); setError('');
    try { await tenantApi.users.roles.assign(tid, uid, userId, selRole); setSelRole(''); onRefresh(); }
    catch (e: unknown) { setError((e as { data?: { message?: string }; message?: string }).data?.message ?? (e as Error).message); }
    finally { setAssigning(false); }
  };

  const remove = async (roleId: string) => {
    setError('');
    try { await tenantApi.users.roles.remove(tid, uid, userId, roleId); onRefresh(); }
    catch (e: unknown) {
      const msg = (e as { data?: { message?: string }; message?: string }).data?.message ?? (e as Error).message;
      setError(msg || 'Failed to remove role.');
    }
  };

  return (
    <div>
      <ErrorBox msg={error} />
      {roles.length === 0 && <p style={{ fontSize: 12, color: '#94a3b8', margin: '0 0 12px' }}>No roles assigned yet.</p>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: roles.length ? 14 : 0 }}>
        {roles.map(r => (
          <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#fff', border: `1px solid ${r.is_system_role ? '#bfdbfe' : '#e2e8f0'}`, borderRadius: 8, padding: '7px 10px 7px 12px', fontSize: 12 }}>
            <div>
              <div style={{ fontWeight: 600, color: r.is_system_role ? '#1d4ed8' : '#0f172a' }}>{r.display_name}</div>
              <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 1 }}>{r.module_name ?? 'Cross-module'}{r.is_system_role ? ' · System' : ''}{r.expires_at ? ` · Expires ${new Date(r.expires_at).toLocaleDateString('en-IN')}` : ''}</div>
            </div>
            {isTenantAdmin && !r.is_system_role && <IconBtn danger onClick={() => remove(r.role_id ?? r.id)} title="Remove role">×</IconBtn>}
          </div>
        ))}
      </div>
      {isTenantAdmin && available.length > 0 && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4 }}>
          <select value={selRole} onChange={e => setSelRole(e.target.value)} style={{ flex: 1, padding: '7px 10px', borderRadius: 7, border: '1px solid #d1d5db', fontSize: 12, background: '#fff' }}>
            <option value="">— assign a role —</option>
            {available.map(r => <option key={r.id} value={r.id}>{r.display_name}{r.module_code ? ` (${r.module_code})` : ''}</option>)}
          </select>
          <button onClick={assign} disabled={!selRole || assigning} style={{ background: '#1a2b6b', color: '#fff', border: 'none', borderRadius: 7, padding: '7px 14px', fontSize: 12, fontWeight: 600, cursor: selRole && !assigning ? 'pointer' : 'not-allowed', opacity: selRole && !assigning ? 1 : 0.5, whiteSpace: 'nowrap' }}>
            {assigning ? 'Assigning…' : '+ Assign'}
          </button>
        </div>
      )}
    </div>
  );
}

function PermissionsTab({ allow, denied }: { allow: string[]; denied: Record<string, string[]> }) {
  if (allow.length === 0) return <p style={{ fontSize: 12, color: '#94a3b8', margin: 0 }}>No effective permissions — assign roles first.</p>;
  return (
    <div>
      {Object.entries(groupPermsByModule(allow)).map(([module, actions]) => (
        <div key={module} style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 }}>{module}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>{actions.map(a => <ActionChip key={a} action={a} />)}</div>
        </div>
      ))}
      {Object.keys(denied).length > 0 && (
        <div style={{ marginTop: 8, paddingTop: 10, borderTop: '1px solid #fee2e2' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#dc2626', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 }}>Explicitly Denied</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {Object.entries(denied).map(([code]) => (
              <span key={code} style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 10, background: '#fef2f2', color: '#dc2626', textDecoration: 'line-through' }}>{code}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function GrantsTab({ userId, tid, uid, isTenantAdmin, isGroupAdmin, grants, onRefresh }: { userId: string; tid: string; uid: string; isTenantAdmin: boolean; isGroupAdmin: boolean; grants: Grant[]; onRefresh: () => void }) {
  const canManage = isTenantAdmin || isGroupAdmin;
  const [allPerms, setAllPerms] = useState<Perm[]>([]);
  const [form, setForm] = useState({ permission_code: '', grant_type: 'ALLOW', expires_in_days: '7', reason: '' });
  const [saving, setSaving] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm(f => ({ ...f, [k]: e.target.value }));

  useEffect(() => {
    if (!canManage) return;
    (tenantApi.permissions.list(tid, uid) as Promise<{ data?: Perm[] }>).then(r => setAllPerms(r.data ?? [])).catch(() => {});
  }, [canManage, tid, uid]);

  const grant = async () => {
    if (!form.permission_code || !form.reason.trim()) { setError('Permission and reason are required.'); return; }
    setSaving(true); setError(''); setSuccess('');
    try {
      await tenantApi.permissions.grant(tid, uid, { user_id: userId, permission_code: form.permission_code, grant_type: form.grant_type, expires_in_days: parseInt(form.expires_in_days), reason: form.reason.trim() });
      setForm(f => ({ ...f, permission_code: '', reason: '' }));
      setSuccess('Grant created.');
      onRefresh();
    } catch (e: unknown) { setError((e as { data?: { message?: string }; message?: string }).data?.message ?? (e as Error).message); }
    finally { setSaving(false); }
  };

  const revoke = async (grantId: string) => {
    setRevoking(grantId); setError('');
    try { await tenantApi.permissions.revoke(tid, uid, grantId); onRefresh(); }
    catch (e: unknown) { setError((e as { data?: { message?: string }; message?: string }).data?.message ?? (e as Error).message); }
    finally { setRevoking(null); }
  };

  const permsByModule = allPerms.reduce((acc: Record<string, Perm[]>, p) => {
    const key = p.module_name ?? 'General';
    if (!acc[key]) acc[key] = [];
    acc[key].push(p);
    return acc;
  }, {});

  return (
    <div>
      <ErrorBox msg={error} />{success && <SuccessBox msg={success} />}
      {grants.length === 0 ? <p style={{ fontSize: 12, color: '#94a3b8', margin: '0 0 14px' }}>No direct grants.</p> : (
        <div style={{ marginBottom: 16 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead><tr style={{ background: '#f8fafc' }}>
              {['Permission', 'Type', 'Expires', 'Reason', canManage ? '' : null].filter(Boolean).map(h => (
                <th key={h!} style={{ textAlign: 'left', padding: '6px 10px', fontSize: 10, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.4, borderBottom: '1px solid #e8ecf0' }}>{h}</th>
              ))}
            </tr></thead>
            <tbody>
              {grants.map((g, i) => (
                <tr key={g.id ?? i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '7px 10px', color: '#1e293b' }}>{g.display_name}</td>
                  <td style={{ padding: '7px 10px' }}><Badge label={g.grant_type ?? 'ALLOW'} color={g.grant_type === 'ALLOW' ? '#dcfce7' : '#fee2e2'} text={g.grant_type === 'ALLOW' ? '#16a34a' : '#dc2626'} /></td>
                  <td style={{ padding: '7px 10px', color: '#64748b', whiteSpace: 'nowrap' }}>{g.expires_at ? new Date(g.expires_at).toLocaleDateString('en-IN') : '—'}</td>
                  <td style={{ padding: '7px 10px', color: '#94a3b8', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{g.reason ?? '—'}</td>
                  {canManage && <td style={{ padding: '7px 10px', textAlign: 'right' }}><IconBtn danger onClick={() => revoke(g.id)} title="Revoke">{revoking === g.id ? '…' : 'Revoke'}</IconBtn></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {canManage && (
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, padding: '14px 16px' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 12 }}>New Direct Grant</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px 80px', gap: 8, marginBottom: 8 }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, color: '#374151', marginBottom: 4 }}>Permission</div>
              <select value={form.permission_code} onChange={set('permission_code')} style={{ width: '100%', padding: '7px 10px', borderRadius: 7, border: '1px solid #d1d5db', fontSize: 12, background: '#fafafa' }}>
                <option value="">— select —</option>
                {Object.entries(permsByModule).map(([module, perms]) => (
                  <optgroup key={module} label={module}>
                    {perms.map(p => <option key={p.id} value={p.code}>{p.display_name}</option>)}
                  </optgroup>
                ))}
              </select>
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, color: '#374151', marginBottom: 4 }}>Type</div>
              <select value={form.grant_type} onChange={set('grant_type')} style={{ width: '100%', padding: '7px 10px', borderRadius: 7, border: '1px solid #d1d5db', fontSize: 12, background: '#fafafa' }}>
                <option value="ALLOW">ALLOW</option>
                {isTenantAdmin && <option value="DENY">DENY</option>}
              </select>
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, color: '#374151', marginBottom: 4 }}>Days</div>
              <input type="number" value={form.expires_in_days} onChange={set('expires_in_days')} min="1" max="90" style={{ width: '100%', padding: '7px 10px', borderRadius: 7, border: '1px solid #d1d5db', fontSize: 12, boxSizing: 'border-box' }} />
            </div>
          </div>
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: '#374151', marginBottom: 4 }}>Reason <span style={{ color: '#dc2626' }}>*</span></div>
            <input value={form.reason} onChange={set('reason')} placeholder="Why is this grant needed?" style={{ width: '100%', padding: '7px 10px', borderRadius: 7, border: '1px solid #d1d5db', fontSize: 12, boxSizing: 'border-box' }} />
          </div>
          <button onClick={grant} disabled={saving || !form.permission_code || !form.reason.trim()} style={{ background: form.grant_type === 'DENY' ? '#dc2626' : '#1a2b6b', color: '#fff', border: 'none', borderRadius: 7, padding: '8px 18px', fontSize: 12, fontWeight: 600, cursor: saving || !form.permission_code || !form.reason.trim() ? 'not-allowed' : 'pointer', opacity: saving || !form.permission_code || !form.reason.trim() ? 0.5 : 1 }}>
            {saving ? 'Granting…' : `Grant ${form.grant_type}`}
          </button>
        </div>
      )}
    </div>
  );
}

function SessionsTab({ userId, tid, uid }: { userId: string; tid: string; uid: string }) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading]   = useState(true);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [error, setError]       = useState('');

  const load = useCallback(() => {
    setLoading(true); setError('');
    (tenantApi.users.sessions.list(tid, uid, userId) as Promise<{ data?: Session[] }>)
      .then(r => setSessions(r.data ?? []))
      .catch(e => setError((e as Error).message))
      .finally(() => setLoading(false));
  }, [userId, tid, uid]);

  useEffect(() => { load(); }, [load]);

  const revoke = async (sessionId: string) => {
    setRevoking(sessionId); setError('');
    try { await tenantApi.users.sessions.revoke(tid, uid, userId, sessionId); load(); }
    catch (e: unknown) { setError((e as Error).message); }
    finally { setRevoking(null); }
  };

  const revokeAll = async () => {
    if (!window.confirm('Sign this user out of all devices? Their active sessions will be terminated immediately.')) return;
    setRevoking('all'); setError('');
    try { await tenantApi.users.sessions.revokeAll(tid, uid, userId); load(); }
    catch (e: unknown) { setError((e as Error).message); }
    finally { setRevoking(null); }
  };

  function parseUA(ua?: string) {
    if (!ua) return 'Unknown device';
    if (ua.includes('Mobile')) return 'Mobile browser';
    if (ua.includes('Chrome')) return 'Chrome';
    if (ua.includes('Firefox')) return 'Firefox';
    if (ua.includes('Safari')) return 'Safari';
    return ua.slice(0, 40);
  }

  if (loading) return <Spinner />;

  return (
    <div>
      <ErrorBox msg={error} />
      {sessions.length > 0 && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
          <button
            onClick={revokeAll} disabled={revoking === 'all'}
            style={{ fontSize: 12, fontWeight: 600, padding: '6px 14px', borderRadius: 7, border: '1px solid #fca5a5', background: revoking === 'all' ? '#f9fafb' : '#fff5f5', color: revoking === 'all' ? '#94a3b8' : '#dc2626', cursor: revoking === 'all' ? 'not-allowed' : 'pointer' }}>
            {revoking === 'all' ? 'Revoking…' : 'Revoke All Sessions'}
          </button>
        </div>
      )}
      {sessions.length === 0 ? (
        <p style={{ fontSize: 12, color: '#94a3b8', margin: 0 }}>No active sessions.</p>
      ) : (
        <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ background: '#f8fafc' }}>
                {['Device', 'IP Address', 'Signed In', 'Expires', ''].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '8px 14px', fontSize: 10, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.5, borderBottom: '1px solid #e2e8f0' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sessions.map((s, i) => (
                <tr key={s.id} style={{ borderBottom: i < sessions.length - 1 ? '1px solid #f1f5f9' : 'none' }}>
                  <td style={{ padding: '10px 14px', color: '#1e293b', fontWeight: 500 }}>{parseUA(s.user_agent)}</td>
                  <td style={{ padding: '10px 14px', color: '#64748b', fontFamily: 'monospace', fontSize: 11 }}>{s.ip_address ?? '—'}</td>
                  <td style={{ padding: '10px 14px', color: '#64748b', whiteSpace: 'nowrap' }}>{new Date(s.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                  <td style={{ padding: '10px 14px', color: '#94a3b8', whiteSpace: 'nowrap' }}>{new Date(s.expires_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                  <td style={{ padding: '10px 14px', textAlign: 'right' }}>
                    <IconBtn danger onClick={() => revoke(s.id)} title="Revoke this session">
                      {revoking === s.id ? '…' : 'Revoke'}
                    </IconBtn>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p style={{ margin: '12px 0 0', fontSize: 11, color: '#cbd5e1' }}>
        Revoking a session signs the user out of that device immediately.
      </p>
    </div>
  );
}

function EditUserTab({ user, tid, uid, isTenantAdmin, isSelf, onSaved }: { user: User; tid: string; uid: string; isTenantAdmin: boolean; isSelf: boolean; onSaved: () => void }) {
  const [name, setName] = useState(user.name ?? '');
  const [email, setEmail] = useState(user.email ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const save = async () => {
    const body: Record<string, string> = {};
    if (name.trim() !== user.name) body.name = name.trim();
    if (isTenantAdmin && email.trim().toLowerCase() !== user.email) body.email = email.trim().toLowerCase();
    if (!Object.keys(body).length) { setError('No changes to save.'); return; }
    setSaving(true); setError(''); setSuccess('');
    try { await tenantApi.users.update(tid, uid, user.id, body); setSuccess('Saved.'); onSaved(); }
    catch (e: unknown) { setError((e as { data?: { message?: string }; message?: string }).data?.message ?? (e as Error).message); }
    finally { setSaving(false); }
  };
  const inp = { width: '100%', padding: '7px 10px', borderRadius: 7, border: '1px solid #d1d5db', fontSize: 13, background: '#fff', boxSizing: 'border-box' as const };
  return (
    <div style={{ maxWidth: 420 }}>
      <ErrorBox msg={error} />{success && <SuccessBox msg={success} />}
      <div style={{ marginBottom: 12 }}><div style={{ fontSize: 11, fontWeight: 600, color: '#374151', marginBottom: 4 }}>Full Name</div><input value={name} onChange={e => setName(e.target.value)} style={inp} /></div>
      <div style={{ marginBottom: 16 }}><div style={{ fontSize: 11, fontWeight: 600, color: '#374151', marginBottom: 4 }}>Email{!isTenantAdmin && <span style={{ color: '#94a3b8', fontWeight: 400 }}> (admin only)</span>}</div><input type="email" value={email} onChange={e => setEmail(e.target.value)} disabled={!isTenantAdmin} style={{ ...inp, background: isTenantAdmin ? '#fff' : '#f8fafc', color: isTenantAdmin ? '#0f172a' : '#94a3b8', cursor: isTenantAdmin ? 'text' : 'not-allowed' }} /></div>
      <button onClick={save} disabled={saving} style={{ background: '#1a2b6b', color: '#fff', border: 'none', borderRadius: 7, padding: '8px 20px', fontSize: 13, fontWeight: 600, cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? 0.7 : 1 }}>{saving ? 'Saving…' : 'Save Changes'}</button>
    </div>
  );
}

function UserPanel({ user, tid, uid, isTenantAdmin, isGroupAdmin }: { user: User; tid: string; uid: string; isTenantAdmin: boolean; isGroupAdmin: boolean }) {
  const [data, setData] = useState<PermData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('roles');
  const isSelf = user.id === uid;
  const showSessions = isTenantAdmin;

  const load = useCallback(() => {
    setLoading(true); setError('');
    (tenantApi.users.permissions.list(tid, uid, user.id) as Promise<PermData>)
      .then(r => setData(r))
      .catch(e => setError((e as Error).message))
      .finally(() => setLoading(false));
  }, [user.id, tid, uid]);

  useEffect(() => { load(); }, [load]);

  const tabBtn = (key: string, label: string) => (
    <button onClick={() => setTab(key)} style={{ padding: '6px 14px', fontSize: 12, fontWeight: 600, border: 'none', cursor: 'pointer', borderRadius: 6, background: tab === key ? '#1a2b6b' : 'transparent', color: tab === key ? '#fff' : '#64748b' }}>{label}</button>
  );

  return (
    <div style={{ background: '#f8fafc', borderTop: '1px solid #e8ecf0', padding: '16px 20px' }}>
      <div style={{ display: 'flex', gap: 4, marginBottom: 16, flexWrap: 'wrap' }}>
        {tabBtn('roles', 'Roles')}
        {tabBtn('permissions', 'Effective Permissions')}
        {tabBtn('grants', 'Direct Grants')}
        {showSessions && tabBtn('sessions', 'Sessions')}
        {(isTenantAdmin || isSelf) && tabBtn('edit', 'Edit')}
      </div>
      {loading && tab !== 'edit' && tab !== 'sessions' && <Spinner />}
      {error && tab !== 'edit' && tab !== 'sessions' && <div style={{ fontSize: 12, color: '#dc2626' }}>{error}</div>}
      {data && tab === 'roles'       && <RolesTab userId={user.id} tid={tid} uid={uid} isTenantAdmin={isTenantAdmin} roles={data.roles} onRefresh={load} />}
      {data && tab === 'permissions' && <PermissionsTab allow={data.allow} denied={data.denied} />}
      {data && tab === 'grants'      && <GrantsTab userId={user.id} tid={tid} uid={uid} isTenantAdmin={isTenantAdmin} isGroupAdmin={isGroupAdmin} grants={data.direct_grants} onRefresh={load} />}
      {tab === 'sessions'            && <SessionsTab userId={user.id} tid={tid} uid={uid} />}
      {tab === 'edit' && <EditUserTab user={user} tid={tid} uid={uid} isTenantAdmin={isTenantAdmin} isSelf={isSelf} onSaved={load} />}
    </div>
  );
}

export default function MembersPage() {
  const { session } = useSession();
  const tid = session?.tenantId ?? '';
  const uid = session?.userId ?? '';
  const isTenantAdmin = session?.isTenantAdmin ?? false;
  const isGroupAdmin  = session?.isGroupAdmin  ?? false;

  const [users,         setUsers]         = useState<User[]>([]);
  const [allRoles,      setAllRoles]      = useState<Role[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [error,         setError]         = useState('');
  const [expandedId,    setExpandedId]    = useState<string | null>(null);
  const [search,        setSearch]        = useState('');
  const [roleFilter,    setRoleFilter]    = useState('');
  const [statusFilter,  setStatusFilter]  = useState('');
  const [userRolesMap,  setUserRolesMap]  = useState<Record<string, Role[]>>({});
  const [loadingFilter, setLoadingFilter] = useState(false);
  const [promotingId,   setPromotingId]   = useState<string | null>(null);
  const [adminError,    setAdminError]    = useState('');
  const [inviteName,    setInviteName]    = useState('');
  const [inviteEmail,   setInviteEmail]   = useState('');
  const [inviting,      setInviting]      = useState(false);
  const [inviteError,   setInviteError]   = useState('');
  const [inviteSuccess, setInviteSuccess] = useState('');
  const [assignUserId,  setAssignUserId]  = useState('');
  const [assignRoleId,  setAssignRoleId]  = useState('');
  const [assigning,     setAssigning]     = useState(false);
  const [assignError,   setAssignError]   = useState('');
  const [assignSuccess, setAssignSuccess] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      tenantApi.users.list(tid, uid) as Promise<{ data?: User[] }>,
      tenantApi.roles.list(tid, uid) as Promise<{ data?: Role[] }>,
    ])
      .then(([ur, rr]) => { setUsers(ur.data ?? []); setAllRoles((rr.data ?? []).filter(r => !r.is_system_role)); })
      .catch(e => setError((e as Error).message))
      .finally(() => setLoading(false));
  }, [tid, uid]);

  useEffect(() => { load(); }, [load]);

  const handleRoleFilter = async (roleId: string) => {
    setRoleFilter(roleId);
    if (!roleId || Object.keys(userRolesMap).length > 0) return;
    setLoadingFilter(true);
    try {
      const results = await Promise.all(users.map(u =>
        (tenantApi.users.roles.list(tid, uid, u.id) as Promise<{ data?: Role[] }>)
          .then(r => [u.id, r.data ?? []] as [string, Role[]])
          .catch(() => [u.id, []] as [string, Role[]])
      ));
      setUserRolesMap(Object.fromEntries(results));
    } finally { setLoadingFilter(false); }
  };

  const filteredUsers = users.filter(u => {
    const isAdm = u.is_tenant_admin === true;
    const isActive = u.is_active !== false;
    if (search) { const q = search.toLowerCase(); if (!u.name?.toLowerCase().includes(q) && !u.email?.toLowerCase().includes(q)) return false; }
    if (statusFilter === 'active' && !isActive) return false;
    if (statusFilter === 'inactive' && isActive) return false;
    if (statusFilter === 'admin' && !isAdm) return false;
    if (statusFilter === 'member' && isAdm) return false;
    if (roleFilter) { const uRoles = userRolesMap[u.id]; if (!uRoles) return true; return uRoles.some(r => r.role_id === roleFilter); }
    return true;
  });

  const handleInvite = async () => {
    if (!inviteName.trim() || !inviteEmail.trim()) { setInviteError('Name and email are required.'); return; }
    if (!inviteEmail.includes('@')) { setInviteError('Enter a valid email.'); return; }
    setInviting(true); setInviteError(''); setInviteSuccess('');
    try {
      await tenantApi.users.create(tid, uid, { name: inviteName.trim(), email: inviteEmail.trim().toLowerCase() });
      setInviteName(''); setInviteEmail('');
      setInviteSuccess('Member added.');
      load();
    } catch (e: unknown) { setInviteError((e as { data?: { message?: string }; message?: string }).data?.message ?? (e as Error).message); }
    finally { setInviting(false); }
  };

  const handleAssign = async () => {
    if (!assignUserId || !assignRoleId) { setAssignError('Select a member and a role.'); return; }
    setAssigning(true); setAssignError(''); setAssignSuccess('');
    try {
      await tenantApi.users.roles.assign(tid, uid, assignUserId, assignRoleId);
      const u = users.find(u => u.id === assignUserId);
      const r = allRoles.find(r => r.id === assignRoleId);
      setAssignSuccess(`Assigned "${r?.display_name}" to ${u?.name ?? 'member'}.`);
      setAssignRoleId(''); setUserRolesMap({}); load();
    } catch (e: unknown) { setAssignError((e as { data?: { message?: string }; message?: string }).data?.message ?? (e as Error).message); }
    finally { setAssigning(false); }
  };

  const handleToggleAdmin = async (e: React.MouseEvent, userId: string, currentlyAdmin: boolean) => {
    e.stopPropagation();
    setPromotingId(userId); setAdminError('');
    try { await tenantApi.users.setAdmin(tid, uid, userId, currentlyAdmin ? 'revoke' : 'grant'); load(); }
    catch (err: unknown) { setAdminError((err as { data?: { message?: string }; message?: string }).data?.message ?? (err as Error).message); }
    finally { setPromotingId(null); }
  };

  const inp = { width: '100%', border: '1px solid #d1d5db', borderRadius: 8, padding: '9px 12px', fontSize: 13, boxSizing: 'border-box' as const, outline: 'none', background: '#fafafa' };

  return (
    <div style={{ padding: '28px 32px', fontFamily: 'inherit' }}>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      <div style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#0f1629' }}>Team Members</h2>
          {!loading && <span style={{ fontSize: 12, color: '#94a3b8' }}>{users.length} total</span>}
        </div>
        <p style={{ margin: '3px 0 0', fontSize: 12, color: '#64748b' }}>Click any member to view their roles, permissions, and direct grants.</p>
      </div>

      <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name or email…" style={{ ...inp, width: 220, flex: '0 0 220px' }} />
        <div style={{ position: 'relative' }}>
          <select value={roleFilter} onChange={e => handleRoleFilter(e.target.value)} style={{ ...inp, width: 200, flex: '0 0 200px', cursor: 'pointer' }}>
            <option value="">All roles</option>
            {allRoles.map(r => <option key={r.id} value={r.id}>{r.display_name}{r.module_code ? ` · ${r.module_code}` : ''}</option>)}
          </select>
          {loadingFilter && <div style={{ position: 'absolute', right: 28, top: '50%', transform: 'translateY(-50%)' }}><Spinner small /></div>}
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={{ ...inp, width: 160, cursor: 'pointer' }}>
          <option value="">All statuses</option>
          <option value="active">Active only</option>
          <option value="inactive">Inactive only</option>
          <option value="admin">Admins only</option>
          <option value="member">Members only</option>
        </select>
        {(search || roleFilter || statusFilter) && (
          <button onClick={() => { setSearch(''); setRoleFilter(''); setStatusFilter(''); }} style={{ background: 'none', border: '1px solid #e2e8f0', borderRadius: 8, padding: '8px 12px', fontSize: 12, color: '#64748b', cursor: 'pointer' }}>Clear filters</button>
        )}
      </div>

      <ErrorBox msg={error} />
      <ErrorBox msg={adminError} />

      {loading ? <Spinner /> : (
        <div style={{ background: '#fff', border: '1px solid #e8ecf0', borderRadius: 12, overflow: 'hidden', marginBottom: 36 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#f8fafc' }}>
                {['Member', 'Email', 'Type', 'Status', ...(isTenantAdmin ? ['Admin Role'] : []), ''].map((h, i) => (
                  <th key={i} style={{ textAlign: 'left', padding: '12px 20px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, borderBottom: '1px solid #e8ecf0' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map(u => {
                const isAdm     = u.is_tenant_admin === true;
                const isInactive = u.is_active === false;
                const expanded  = expandedId === u.id;
                const isSelf    = u.id === uid;
                const promoting = promotingId === u.id;
                const colSpan   = isTenantAdmin ? 6 : 5;
                return (
                  <>
                    <tr key={u.id} onClick={() => setExpandedId(prev => prev === u.id ? null : u.id)}
                      style={{ borderBottom: expanded ? 'none' : '1px solid #f1f5f9', cursor: 'pointer', background: expanded ? '#f0f4ff' : 'transparent' }}>
                      <td style={{ padding: '14px 20px' }}><div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Avatar name={u.name} /><span style={{ fontWeight: 600, color: '#0f172a' }}>{u.name}</span></div></td>
                      <td style={{ padding: '14px 20px', color: '#64748b' }}>{u.email}</td>
                      <td style={{ padding: '14px 20px' }}>{isAdm ? <Badge label="Admin" color="#dbeafe" text="#1d4ed8" /> : <Badge label="Member" color="#f1f5f9" text="#64748b" />}</td>
                      <td style={{ padding: '14px 20px' }}>{isInactive ? <Badge label="Inactive" color="#fee2e2" text="#dc2626" /> : <Badge label="Active" color="#dcfce7" text="#16a34a" />}</td>
                      {isTenantAdmin && (
                        <td style={{ padding: '10px 20px' }} onClick={e => e.stopPropagation()}>
                          {isSelf ? <span style={{ fontSize: 11, color: '#94a3b8' }}>You</span> : (
                            <button onClick={e => handleToggleAdmin(e, u.id, isAdm)} disabled={promoting}
                              style={{ fontSize: 11, fontWeight: 600, padding: '4px 10px', borderRadius: 6, border: 'none', cursor: promoting ? 'not-allowed' : 'pointer', background: isAdm ? '#fee2e2' : '#dcfce7', color: isAdm ? '#dc2626' : '#16a34a', opacity: promoting ? 0.6 : 1 }}>
                              {promoting ? '…' : isAdm ? 'Revoke Admin' : 'Make Admin'}
                            </button>
                          )}
                        </td>
                      )}
                      <td style={{ padding: '14px 20px', textAlign: 'right', color: '#94a3b8', fontSize: 12 }}>{expanded ? '▲ Close' : '▼ Details'}</td>
                    </tr>
                    {expanded && (
                      <tr key={`${u.id}-panel`} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td colSpan={colSpan} style={{ padding: 0 }}>
                          <UserPanel user={u} tid={tid} uid={uid} isTenantAdmin={isTenantAdmin} isGroupAdmin={isGroupAdmin} />
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}
              {filteredUsers.length === 0 && (
                <tr><td colSpan={isTenantAdmin ? 6 : 5} style={{ padding: '40px 20px', textAlign: 'center', color: '#94a3b8' }}>{users.length === 0 ? 'No members yet.' : 'No members match filters.'}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {(isTenantAdmin || isGroupAdmin) && (
        <>
          <div style={{ borderTop: '2px solid #f1f5f9', marginBottom: 28 }} />
          <div style={{ marginBottom: 18 }}>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#0f1629' }}>Manage Access</h2>
            <p style={{ margin: '3px 0 0', fontSize: 12, color: '#64748b' }}>Add members or assign roles.</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
            {isTenantAdmin && (
              <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '22px 24px' }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>Add Member</div>
                <p style={{ fontSize: 12, color: '#64748b', margin: '0 0 18px' }}>Create a new account. They can sign in immediately.</p>
                <ErrorBox msg={inviteError} />{inviteSuccess && <SuccessBox msg={inviteSuccess} />}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div><div style={{ fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 5 }}>Full Name</div><input value={inviteName} onChange={e => setInviteName(e.target.value)} placeholder="Jane Smith" onKeyDown={e => e.key === 'Enter' && handleInvite()} style={inp} /></div>
                  <div><div style={{ fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 5 }}>Email Address</div><input type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} placeholder="jane@company.com" onKeyDown={e => e.key === 'Enter' && handleInvite()} style={inp} /></div>
                  <button onClick={handleInvite} disabled={inviting} style={{ background: '#1a2b6b', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 18px', fontSize: 13, fontWeight: 600, cursor: inviting ? 'not-allowed' : 'pointer', opacity: inviting ? 0.7 : 1, alignSelf: 'flex-start' }}>{inviting ? 'Adding…' : '+ Add Member'}</button>
                </div>
              </div>
            )}
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '22px 24px' }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>Assign Role</div>
              <p style={{ fontSize: 12, color: '#64748b', margin: '0 0 18px' }}>Quickly assign a role to any member.</p>
              <ErrorBox msg={assignError} />{assignSuccess && <SuccessBox msg={assignSuccess} />}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div><div style={{ fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 5 }}>Member</div><select value={assignUserId} onChange={e => setAssignUserId(e.target.value)} style={{ ...inp, cursor: 'pointer' }}><option value="">— select a member —</option>{users.filter(u => u.is_active !== false).map(u => <option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}</select></div>
                <div><div style={{ fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 5 }}>Role</div><select value={assignRoleId} onChange={e => setAssignRoleId(e.target.value)} style={{ ...inp, cursor: 'pointer' }}><option value="">— select a role —</option>{allRoles.map(r => <option key={r.id} value={r.id}>{r.display_name}{r.module_code ? ` · ${r.module_code}` : ''}</option>)}</select></div>
                <button onClick={handleAssign} disabled={!assignUserId || !assignRoleId || assigning} style={{ background: '#1a2b6b', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 18px', fontSize: 13, fontWeight: 600, cursor: (!assignUserId || !assignRoleId || assigning) ? 'not-allowed' : 'pointer', opacity: (!assignUserId || !assignRoleId || assigning) ? 0.5 : 1, alignSelf: 'flex-start' }}>{assigning ? 'Assigning…' : '+ Assign Role'}</button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

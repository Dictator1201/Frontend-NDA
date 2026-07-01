'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession, isAdmin } from '@arth/hooks';
import { tenantApi } from '@/lib/client/api';

const ACTIONS = ['read', 'create', 'update', 'delete', 'approve'] as const;

interface Role { id: string; code: string; display_name: string; description?: string; module_code?: string; is_system_role?: boolean; }
interface FlatMod { code: string; display_name: string; isChild: boolean; }

function flattenModules(modules: { code: string; display_name: string; children?: { code: string; display_name: string }[] }[]): FlatMod[] {
  const rows: FlatMod[] = [];
  for (const m of modules) {
    rows.push({ code: m.code, display_name: m.display_name, isChild: false });
    for (const c of (m.children ?? [])) {
      rows.push({ code: c.code, display_name: c.display_name, isChild: true });
    }
  }
  return rows;
}

function Spinner() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}>
      <div style={{ width: 28, height: 28, border: '2.5px solid #e2e8f0', borderTopColor: '#1a2b6b', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}

function Checkbox({ checked, disabled, onChange }: { checked: boolean; disabled?: boolean; onChange: () => void }) {
  return (
    <div onClick={disabled ? undefined : onChange} style={{ width: 22, height: 22, borderRadius: 5, background: checked ? '#1a2b6b' : '#fff', border: `1.5px solid ${checked ? '#1a2b6b' : '#cbd5e1'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: disabled ? 'default' : 'pointer', flexShrink: 0, transition: 'all 0.12s', opacity: disabled ? 0.5 : 1 }}>
      {checked && <svg width="13" height="13" viewBox="0 0 13 13" fill="none"><path d="M2 7l3 3 6-6" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
    </div>
  );
}

function IconBtn({ onClick, title, children, danger, disabled }: { onClick: () => void; title: string; children: React.ReactNode; danger?: boolean; disabled?: boolean }) {
  const [hover, setHover] = useState(false);
  return (
    <button onClick={onClick} title={title} disabled={disabled} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ background: hover && !disabled ? (danger ? '#fef2f2' : '#f1f5f9') : 'transparent', border: 'none', cursor: disabled ? 'default' : 'pointer', borderRadius: 6, padding: '4px 6px', color: danger ? (hover && !disabled ? '#dc2626' : '#94a3b8') : (hover && !disabled ? '#1a2b6b' : '#94a3b8'), display: 'flex', alignItems: 'center', transition: 'all 0.1s', opacity: disabled ? 0.4 : 1 }}>
      {children}
    </button>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,22,41,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
      <div style={{ background: '#fff', borderRadius: 14, padding: '32px 36px', width: 440, maxWidth: '90vw', boxShadow: '0 20px 60px rgba(0,0,0,0.25)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#0f1629' }}>{title}</h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', fontSize: 20, padding: 0 }}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void; placeholder?: string }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 6 }}>{label}</label>
      <input value={value} onChange={onChange} placeholder={placeholder} style={{ width: '100%', padding: '10px 13px', borderRadius: 8, border: '1.5px solid #d1d5db', fontSize: 13, outline: 'none', boxSizing: 'border-box', color: '#0f172a' }} />
    </div>
  );
}

function ModalActions({ onCancel, onSubmit, submitting, label }: { onCancel: () => void; onSubmit: () => void; submitting: boolean; label: string }) {
  return (
    <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 8 }}>
      <button onClick={onCancel} style={{ padding: '10px 18px', borderRadius: 8, border: '1.5px solid #e2e8f0', background: '#fff', fontSize: 13, fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>Cancel</button>
      <button onClick={onSubmit} disabled={submitting} style={{ padding: '10px 20px', borderRadius: 8, background: '#1a2b6b', color: '#fff', border: 'none', fontSize: 13, fontWeight: 600, cursor: submitting ? 'wait' : 'pointer', opacity: submitting ? 0.7 : 1 }}>
        {submitting ? 'Saving…' : label}
      </button>
    </div>
  );
}

function ErrorBox({ msg }: { msg: string }) {
  return <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '10px 14px', marginBottom: 16, fontSize: 13, color: '#dc2626' }}>{msg}</div>;
}

function CreateRoleModal({ tid, uid, onClose, onDone }: { tid: string; uid: string; onClose: () => void; onDone: (r: Role) => void }) {
  const [form, setForm] = useState({ code: '', display_name: '', description: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [k]: e.target.value }));
  const submit = async () => {
    if (!form.code || !form.display_name) return setError('Code and display name are required.');
    setSaving(true); setError('');
    try { const r = await tenantApi.roles.create(tid, uid, { ...form, permission_level: 10 }); onDone(r as Role); }
    catch (e: unknown) { setError((e as Error).message); }
    finally { setSaving(false); }
  };
  return (
    <Modal title="Create Role" onClose={onClose}>
      {error && <ErrorBox msg={error} />}
      <Field label="Role Code" value={form.code} onChange={set('code')} placeholder="e.g. deal-analyst" />
      <Field label="Display Name" value={form.display_name} onChange={set('display_name')} placeholder="e.g. Deal Analyst" />
      <Field label="Description" value={form.description} onChange={set('description')} placeholder="Optional" />
      <ModalActions onCancel={onClose} onSubmit={submit} submitting={saving} label="Create Role" />
    </Modal>
  );
}

function EditRoleModal({ tid, uid, role, onClose, onDone }: { tid: string; uid: string; role: Role; onClose: () => void; onDone: (p: Partial<Role>) => void }) {
  const [form, setForm] = useState({ display_name: role.display_name, description: role.description ?? '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [k]: e.target.value }));
  const submit = async () => {
    if (!form.display_name.trim()) return setError('Display name is required.');
    setSaving(true); setError('');
    try {
      await tenantApi.roles.update(tid, uid, role.id, { display_name: form.display_name.trim(), description: form.description.trim() || null });
      onDone({ display_name: form.display_name.trim(), description: form.description.trim() || undefined });
    } catch (e: unknown) { setError((e as Error).message); }
    finally { setSaving(false); }
  };
  return (
    <Modal title={`Edit "${role.display_name}"`} onClose={onClose}>
      {error && <ErrorBox msg={error} />}
      <div style={{ marginBottom: 12, padding: '8px 12px', background: '#f8fafc', borderRadius: 8, fontSize: 12, color: '#64748b' }}>
        Role code: <code style={{ fontWeight: 700, color: '#374151' }}>{role.code}</code> — cannot be changed.
      </div>
      <Field label="Display Name" value={form.display_name} onChange={set('display_name')} placeholder="e.g. Deal Analyst" />
      <Field label="Description" value={form.description} onChange={set('description')} placeholder="Optional" />
      <ModalActions onCancel={onClose} onSubmit={submit} submitting={saving} label="Save changes" />
    </Modal>
  );
}

export default function RolesPermissionsPage() {
  const { session } = useSession();
  const tid = session?.tenantId ?? '';
  const uid = session?.userId ?? '';
  const canManage = isAdmin(session);

  const [roles,        setRoles]        = useState<Role[]>([]);
  const [flatMods,     setFlatMods]     = useState<FlatMod[]>([]);
  const [selRole,      setSelRole]      = useState<Role | null>(null);
  const [savedPerms,   setSavedPerms]   = useState<Record<string, boolean>>({});
  const [perms,        setPerms]        = useState<Record<string, boolean>>({});
  const [loading,      setLoading]      = useState(true);
  const [loadingPerms, setLoadingPerms] = useState(false);
  const [saving,       setSaving]       = useState(false);
  const [deleting,     setDeleting]     = useState<string | null>(null);
  const [error,        setError]        = useState('');
  const [showCreate,   setShowCreate]   = useState(false);
  const [editTarget,   setEditTarget]   = useState<Role | null>(null);

  const isDirty = Object.keys({ ...savedPerms, ...perms }).some(k => perms[k] !== savedPerms[k]);

  const loadRoles = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [rr, mr] = await Promise.all([
        tenantApi.roles.list(tid, uid) as Promise<{ data?: Role[] }>,
        tenantApi.modules.tenantList(tid, uid) as Promise<{ data?: { code: string; display_name: string; children?: { code: string; display_name: string }[] }[] }>,
      ]);
      // Strip system-managed roles (TENANT_ADMIN, GROUP_ADMIN) — those are
      // internal booking-keeping roles not meant to be managed by tenant admins.
      const r = (rr.data ?? []).filter((role: Role) => !role.is_system_role);
      const m = mr.data ?? [];
      setRoles(r); setFlatMods(flattenModules(m));
      if (r.length > 0 && !selRole) setSelRole(r[0]);
    } catch (e: unknown) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, [tid, uid]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { loadRoles(); }, [loadRoles]);

  useEffect(() => {
    if (!selRole) return;
    setLoadingPerms(true); setPerms({}); setSavedPerms({});
    (tenantApi.roles.getPermissions(tid, uid, selRole.id) as Promise<{ data?: { code: string }[] }>)
      .then(r => {
        const map = codesToMap((r.data ?? []).map(p => p.code), flatMods);
        setPerms(map); setSavedPerms(map);
      })
      .catch(e => setError((e as Error).message))
      .finally(() => setLoadingPerms(false));
  }, [selRole?.id, flatMods.length]); // eslint-disable-line react-hooks/exhaustive-deps

  function codesToMap(codes: string[], rows: FlatMod[]) {
    const set = new Set(codes);
    const m: Record<string, boolean> = {};
    rows.forEach(mod => ACTIONS.forEach(a => { m[`${mod.code}_${a}`] = set.has(`${mod.code}.${a}`); }));
    return m;
  }

  const toggle = (modCode: string, action: string) => {
    if (!canManage) return;
    setPerms(p => ({ ...p, [`${modCode}_${action}`]: !p[`${modCode}_${action}`] }));
  };

  const handleSave = async () => {
    const changed = Object.keys({ ...savedPerms, ...perms }).filter(k => perms[k] !== savedPerms[k]);
    if (!changed.length) return;
    setSaving(true); setError('');
    try {
      for (const key of changed) {
        const [modCode, action] = key.split('_');
        const r = await tenantApi.roles.togglePermission(tid, uid, selRole!.id, modCode, action, perms[key]) as { active_codes?: string[] };
        if (r.active_codes) {
          const serverMap = codesToMap(r.active_codes, flatMods);
          setPerms(serverMap); setSavedPerms(serverMap);
        }
      }
      setSavedPerms(p => ({ ...p }));
    } catch (e: unknown) { setError((e as Error).message); }
    finally { setSaving(false); }
  };

  const handleDeleteRole = async (role: Role) => {
    if (!window.confirm(`Delete role "${role.display_name}"?`)) return;
    setDeleting(role.id); setError('');
    try {
      await tenantApi.roles.delete(tid, uid, role.id);
      const next = roles.filter(r => r.id !== role.id);
      setRoles(next);
      if (selRole?.id === role.id) setSelRole(next[0] ?? null);
    } catch (e: unknown) { setError((e as Error).message); }
    finally { setDeleting(null); }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      <div style={{ padding: '28px 32px 20px', borderBottom: '1px solid #e8ecf0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: '#0f1629' }}>Roles &amp; Permissions</h1>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
              {roles.length} role{roles.length !== 1 ? 's' : ''} · {flatMods.length} module{flatMods.length !== 1 ? 's' : ''}.
              {canManage ? ' Click a cell to stage, then Save.' : ' View-only.'}
            </p>
          </div>
          {canManage && (
            <button onClick={() => setShowCreate(true)} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '10px 18px', borderRadius: 9, background: '#1a2b6b', color: '#fff', border: 'none', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
              <span style={{ fontSize: 18, lineHeight: 1 }}>+</span> Add role
            </button>
          )}
        </div>
      </div>

      {error && (
        <div style={{ margin: '12px 32px 0', padding: '10px 14px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, fontSize: 13, color: '#dc2626' }}>
          {error}
          <button onClick={() => setError('')} style={{ float: 'right', background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', fontWeight: 700 }}>✕</button>
        </div>
      )}

      {loading ? <Spinner /> : (
        <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
          {/* Role list */}
          <div style={{ width: 268, flexShrink: 0, borderRight: '1px solid #e8ecf0', overflowY: 'auto', padding: '16px 10px' }}>
            {roles.map(r => {
              const active = selRole?.id === r.id;
              const busy = deleting === r.id;
              return (
                <div key={r.id} onClick={() => { if (!busy) setSelRole(r); }}
                  style={{ padding: '10px 12px', borderRadius: 10, marginBottom: 4, background: active ? '#1a2b6b' : 'transparent', cursor: busy ? 'wait' : 'pointer', display: 'flex', alignItems: 'flex-start', gap: 8, border: '1px solid transparent' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: active ? '#fff' : '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.display_name}</div>
                    <div style={{ fontSize: 11, color: active ? '#93c5fd' : '#64748b', marginTop: 1 }}>{r.code}</div>
                  </div>
                  {canManage && !r.is_system_role && (
                    <div style={{ display: 'flex', gap: 2, flexShrink: 0 }} onClick={e => e.stopPropagation()}>
                      <IconBtn title="Edit" onClick={() => setEditTarget(r)}>✎</IconBtn>
                      <IconBtn title="Delete" danger disabled={busy} onClick={() => handleDeleteRole(r)}>
                        {busy ? '…' : '×'}
                      </IconBtn>
                    </div>
                  )}
                </div>
              );
            })}
            {roles.length === 0 && (
              <div style={{ padding: '24px 12px', textAlign: 'center', fontSize: 12, color: '#94a3b8' }}>
                No roles yet.{canManage ? ' Create one above.' : ''}
              </div>
            )}
          </div>

          {/* Permission matrix */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '24px 32px', display: 'flex', flexDirection: 'column' }}>
            {selRole ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                  <div>
                    <h2 style={{ margin: '0 0 4px', fontSize: 18, fontWeight: 700, color: '#0f1629' }}>{selRole.display_name}</h2>
                    <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>{selRole.description ?? selRole.code}</p>
                  </div>
                  {canManage && (
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      {isDirty && <span style={{ fontSize: 12, color: '#f59e0b', fontWeight: 600 }}>Unsaved changes</span>}
                      <button onClick={() => setPerms(savedPerms)} disabled={!isDirty || saving}
                        style={{ padding: '8px 16px', borderRadius: 8, fontSize: 13, fontWeight: 600, border: '1.5px solid #e2e8f0', background: '#fff', color: isDirty ? '#374151' : '#94a3b8', cursor: isDirty && !saving ? 'pointer' : 'default', opacity: isDirty && !saving ? 1 : 0.5 }}>
                        Discard
                      </button>
                      <button onClick={handleSave} disabled={!isDirty || saving}
                        style={{ padding: '8px 18px', borderRadius: 8, fontSize: 13, fontWeight: 600, background: isDirty && !saving ? '#1a2b6b' : '#94a3b8', color: '#fff', border: 'none', cursor: isDirty && !saving ? 'pointer' : 'default' }}>
                        {saving ? 'Saving…' : 'Save changes'}
                      </button>
                    </div>
                  )}
                </div>

                {loadingPerms ? <Spinner /> : (
                  <div style={{ border: '1px solid #e8ecf0', borderRadius: 12, overflow: 'hidden' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                      <thead>
                        <tr style={{ background: '#f8fafc' }}>
                          <th style={{ textAlign: 'left', padding: '12px 20px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, borderBottom: '1px solid #e8ecf0', width: '35%' }}>Module</th>
                          {ACTIONS.map(a => (
                            <th key={a} style={{ textAlign: 'center', padding: '12px 16px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, borderBottom: '1px solid #e8ecf0' }}>{a}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {flatMods.map((mod, i) => (
                          <tr key={mod.code} style={{ borderBottom: i < flatMods.length - 1 ? '1px solid #f1f5f9' : 'none', background: mod.isChild ? '#fafbff' : '#fff' }}>
                            <td style={{ padding: mod.isChild ? '11px 20px 11px 38px' : '13px 20px', color: mod.isChild ? '#475569' : '#0f172a', fontWeight: mod.isChild ? 400 : 500 }}>
                              {mod.isChild && <span style={{ marginRight: 6, color: '#cbd5e1', fontSize: 12 }}>└</span>}
                              {mod.display_name}
                            </td>
                            {ACTIONS.map(a => {
                              const key = `${mod.code}_${a}`;
                              const current = !!perms[key];
                              const dirty = current !== !!savedPerms[key];
                              return (
                                <td key={a} style={{ textAlign: 'center', padding: '13px 16px' }}>
                                  <div style={{ display: 'flex', justifyContent: 'center', position: 'relative' }}>
                                    <Checkbox checked={current} disabled={!canManage || saving} onChange={() => toggle(mod.code, a)} />
                                    {dirty && <div style={{ position: 'absolute', top: -3, right: 'calc(50% - 14px)', width: 7, height: 7, borderRadius: '50%', background: '#f59e0b', border: '1.5px solid #fff' }} />}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                        {flatMods.length === 0 && (
                          <tr><td colSpan={6} style={{ padding: '40px 20px', textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>No modules assigned — ask a system admin to enable modules.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#94a3b8', fontSize: 13 }}>Select a role to manage its permissions.</div>
            )}
          </div>
        </div>
      )}

      {showCreate && <CreateRoleModal tid={tid} uid={uid} onClose={() => setShowCreate(false)} onDone={r => { setRoles(rs => [...rs, r]); setSelRole(r); setShowCreate(false); }} />}
      {editTarget && <EditRoleModal tid={tid} uid={uid} role={editTarget} onClose={() => setEditTarget(null)} onDone={patch => { setRoles(rs => rs.map(r => r.id === editTarget.id ? { ...r, ...patch } : r)); if (selRole?.id === editTarget.id) setSelRole(r => r ? { ...r, ...patch } : r); setEditTarget(null); }} />}
    </div>
  );
}

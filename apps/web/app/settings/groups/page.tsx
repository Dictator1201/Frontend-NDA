'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession, isAdmin } from '@arth/hooks';
import { tenantApi } from '@/lib/client/api';

interface Group  { id: string; name: string; description?: string; member_count?: number; }
interface Member { user_id: string; name?: string; email?: string; is_admin?: boolean; }
interface Role   { id: string; role_id?: string; code?: string; display_name: string; module_code?: string; module_name?: string; is_system_role?: boolean; }
interface User   { id: string; name?: string; email?: string; is_active?: boolean; }
interface Perm   { id: string; code: string; display_name?: string; module_name?: string; }
interface EffectivePerms { allow: string[]; roles: Role[]; }

function Avatar({ name, size = 32 }: { name?: string; size?: number }) {
  const initials = (name ?? '?').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  const palette = ['#1a2b6b', '#2563eb', '#0891b2', '#059669', '#7c3aed', '#db2777'];
  const bg = palette[(initials.charCodeAt(0) || 0) % palette.length];
  return <div style={{ width: size, height: size, borderRadius: size / 2, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: size * 0.34, fontWeight: 700, flexShrink: 0 }}>{initials}</div>;
}

function Badge({ label, color = '#e2e8f0', text = '#475569' }: { label: string; color?: string; text?: string }) {
  return <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 20, background: color, color: text, textTransform: 'uppercase', letterSpacing: 0.4 }}>{label}</span>;
}

function Spinner({ size = 26 }: { size?: number }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
      <div style={{ width: size, height: size, border: '2.5px solid #e2e8f0', borderTopColor: '#1a2b6b', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}

function IconBtn({ onClick, title, children, danger }: { onClick: () => void; title?: string; children: React.ReactNode; danger?: boolean }) {
  const [hover, setHover] = useState(false);
  return (
    <button onClick={onClick} title={title} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ background: hover ? (danger ? '#fef2f2' : '#f1f5f9') : 'transparent', border: 'none', cursor: 'pointer', borderRadius: 6, padding: '5px 7px', fontSize: 14, color: danger ? (hover ? '#dc2626' : '#94a3b8') : (hover ? '#1a2b6b' : '#94a3b8'), display: 'flex', alignItems: 'center', transition: 'all 0.1s' }}>
      {children}
    </button>
  );
}

function Modal({ title, onClose, children, width = 440 }: { title: string; onClose: () => void; children: React.ReactNode; width?: number }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,22,41,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
      <div style={{ background: '#fff', borderRadius: 14, padding: '28px 32px', width, maxWidth: '90vw', boxShadow: '0 20px 60px rgba(0,0,0,0.25)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#0f1629' }}>{title}</h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', fontSize: 20, padding: 0 }}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function CreateGroupModal({ tid, uid, onClose, onDone }: { tid: string; uid: string; onClose: () => void; onDone: (g: Group) => void }) {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const submit = async () => {
    if (!name.trim()) return setError('Name is required.');
    setSaving(true); setError('');
    try { const r = await tenantApi.groups.create(tid, uid, { name: name.trim(), description: desc.trim() || undefined }); onDone(r as Group); }
    catch (e: unknown) { setError((e as Error).message); }
    finally { setSaving(false); }
  };
  return (
    <Modal title="Create Group" onClose={onClose}>
      {error && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '8px 12px', marginBottom: 12, fontSize: 12, color: '#dc2626' }}>{error}</div>}
      <div style={{ marginBottom: 12 }}>
        <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 5 }}>Group Name</label>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Deal Team" style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #d1d5db', fontSize: 13, boxSizing: 'border-box' as const }} />
      </div>
      <div style={{ marginBottom: 20 }}>
        <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 5 }}>Description <span style={{ fontWeight: 400, color: '#94a3b8' }}>(optional)</span></label>
        <input value={desc} onChange={e => setDesc(e.target.value)} placeholder="What is this group for?" style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #d1d5db', fontSize: 13, boxSizing: 'border-box' as const }} />
      </div>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
        <button onClick={onClose} style={{ padding: '9px 18px', borderRadius: 8, border: '1.5px solid #e2e8f0', background: '#fff', fontSize: 13, fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>Cancel</button>
        <button onClick={submit} disabled={saving} style={{ padding: '9px 20px', borderRadius: 8, background: '#1a2b6b', color: '#fff', border: 'none', fontSize: 13, fontWeight: 600, cursor: saving ? 'wait' : 'pointer', opacity: saving ? 0.7 : 1 }}>{saving ? 'Creating…' : 'Create Group'}</button>
      </div>
    </Modal>
  );
}

function AddMemberModal({ tid, uid, groupId, addableUsers, onClose, onDone }: { tid: string; uid: string; groupId: string; addableUsers: User[]; onClose: () => void; onDone: () => void }) {
  const [selUserId, setSelUserId] = useState('');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const submit = async () => {
    if (!selUserId) return setError('Select a member.');
    setAdding(true); setError('');
    try { await tenantApi.groups.members.add(tid, uid, groupId, selUserId); onDone(); }
    catch (e: unknown) { setError((e as Error).message); }
    finally { setAdding(false); }
  };
  return (
    <Modal title="Add Member" onClose={onClose}>
      {error && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '8px 12px', marginBottom: 12, fontSize: 12, color: '#dc2626' }}>{error}</div>}
      <div style={{ marginBottom: 20 }}>
        <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 5 }}>Member</label>
        <select value={selUserId} onChange={e => setSelUserId(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #d1d5db', fontSize: 13, background: '#fff' }}>
          <option value="">— select a member —</option>
          {addableUsers.map(u => <option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}
        </select>
        {addableUsers.length === 0 && <p style={{ margin: '6px 0 0', fontSize: 12, color: '#94a3b8' }}>All active members are already in this group.</p>}
      </div>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
        <button onClick={onClose} style={{ padding: '9px 18px', borderRadius: 8, border: '1.5px solid #e2e8f0', background: '#fff', fontSize: 13, fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>Cancel</button>
        <button onClick={submit} disabled={adding || !selUserId} style={{ padding: '9px 20px', borderRadius: 8, background: '#1a2b6b', color: '#fff', border: 'none', fontSize: 13, fontWeight: 600, cursor: adding || !selUserId ? 'not-allowed' : 'pointer', opacity: adding || !selUserId ? 0.5 : 1 }}>{adding ? 'Adding…' : 'Add to Group'}</button>
      </div>
    </Modal>
  );
}

function AssignRoleModal({ tid, uid, groupId, assignableRoles, onClose, onDone }: { tid: string; uid: string; groupId: string; assignableRoles: Role[]; onClose: () => void; onDone: () => void }) {
  const [selRoleId, setSelRoleId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const submit = async () => {
    if (!selRoleId) return setError('Select a role.');
    setSaving(true); setError('');
    try { await tenantApi.groups.roles.assign(tid, uid, groupId, selRoleId); onDone(); }
    catch (e: unknown) { setError((e as Error).message); }
    finally { setSaving(false); }
  };
  return (
    <Modal title="Assign Role to Group" onClose={onClose}>
      {error && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '8px 12px', marginBottom: 12, fontSize: 12, color: '#dc2626' }}>{error}</div>}
      <p style={{ fontSize: 12, color: '#64748b', margin: '0 0 16px' }}>All group members will inherit this role's permissions.</p>
      <div style={{ marginBottom: 20 }}>
        <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 5 }}>Role</label>
        <select value={selRoleId} onChange={e => setSelRoleId(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #d1d5db', fontSize: 13, background: '#fff' }}>
          <option value="">— select a role —</option>
          {assignableRoles.map(r => <option key={r.id} value={r.id}>{r.display_name}{r.module_code ? ` · ${r.module_code}` : ''}</option>)}
        </select>
        {assignableRoles.length === 0 && <p style={{ margin: '6px 0 0', fontSize: 12, color: '#94a3b8' }}>All available roles are already assigned.</p>}
      </div>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
        <button onClick={onClose} style={{ padding: '9px 18px', borderRadius: 8, border: '1.5px solid #e2e8f0', background: '#fff', fontSize: 13, fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>Cancel</button>
        <button onClick={submit} disabled={saving || !selRoleId} style={{ padding: '9px 20px', borderRadius: 8, background: '#1a2b6b', color: '#fff', border: 'none', fontSize: 13, fontWeight: 600, cursor: saving || !selRoleId ? 'not-allowed' : 'pointer', opacity: saving || !selRoleId ? 0.5 : 1 }}>{saving ? 'Assigning…' : 'Assign Role'}</button>
      </div>
    </Modal>
  );
}

function GrantMemberAccessModal({ tid, uid, groupId, member, onClose, onDone }: {
  tid: string; uid: string; groupId: string; member: Member; onClose: () => void; onDone: () => void;
}) {
  const [tab, setTab] = useState<'role' | 'permission'>('role');
  const [myRoles, setMyRoles] = useState<Role[]>([]);
  const [myPerms, setMyPerms] = useState<Perm[]>([]);
  const [selRole, setSelRole] = useState('');
  const [permCode, setPermCode] = useState('');
  const [permReason, setPermReason] = useState('');
  const [permDays, setPermDays] = useState('7');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    Promise.all([
      tenantApi.users.roles.list(tid, uid, uid) as Promise<{ data?: Role[] }>,
      tenantApi.users.permissions.list(tid, uid, uid) as Promise<EffectivePerms>,
      tenantApi.permissions.list(tid, uid) as Promise<{ data?: Perm[] }>,
    ]).then(([rr, ep, pp]) => {
      setMyRoles((rr.data ?? []).filter(r => !r.is_system_role));
      const allowSet = new Set(ep.allow ?? []);
      setMyPerms((pp.data ?? []).filter(p => allowSet.has(p.code)));
    }).catch(e => setError((e as Error).message))
    .finally(() => setLoading(false));
  }, [tid, uid]);

  const assignRole = async () => {
    if (!selRole) return;
    setSaving(true); setError(''); setSuccess('');
    try {
      await tenantApi.groups.members.assignRole(tid, uid, groupId, member.user_id, selRole);
      setSuccess('Role assigned successfully.');
      setSelRole('');
    } catch (e: unknown) { setError((e as { data?: { message?: string }; message?: string }).data?.message ?? (e as Error).message); }
    finally { setSaving(false); }
  };

  const grantPerm = async () => {
    if (!permCode || !permReason.trim()) { setError('Permission and reason are required.'); return; }
    setSaving(true); setError(''); setSuccess('');
    try {
      await tenantApi.groups.members.grantPermission(tid, uid, groupId, member.user_id, {
        permission_code: permCode, reason: permReason.trim(), expires_in_days: parseInt(permDays),
      });
      setSuccess('Permission granted successfully.');
      setPermCode(''); setPermReason('');
    } catch (e: unknown) { setError((e as { data?: { message?: string }; message?: string }).data?.message ?? (e as Error).message); }
    finally { setSaving(false); }
  };

  const inp = { width: '100%', padding: '8px 11px', borderRadius: 8, border: '1.5px solid #d1d5db', fontSize: 13, background: '#fff', boxSizing: 'border-box' as const };
  const tabBtn = (key: 'role' | 'permission', label: string) => (
    <button onClick={() => { setTab(key); setError(''); setSuccess(''); }} style={{ padding: '6px 16px', fontSize: 12, fontWeight: 600, border: 'none', cursor: 'pointer', borderRadius: 6, background: tab === key ? '#1a2b6b' : '#f1f5f9', color: tab === key ? '#fff' : '#64748b' }}>{label}</button>
  );

  const permsByModule = myPerms.reduce((acc: Record<string, Perm[]>, p) => {
    const key = p.module_name ?? 'General';
    if (!acc[key]) acc[key] = [];
    acc[key].push(p);
    return acc;
  }, {});

  return (
    <Modal title={`Grant Access — ${member.name ?? member.email}`} onClose={onClose} width={480}>
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 32 }}>
          <div style={{ width: 24, height: 24, border: '2.5px solid #e2e8f0', borderTopColor: '#1a2b6b', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', gap: 6, marginBottom: 20 }}>
            {tabBtn('role', 'Assign Role')}
            {tabBtn('permission', 'Grant Permission')}
          </div>
          {error && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '8px 12px', marginBottom: 12, fontSize: 12, color: '#dc2626' }}>{error}</div>}
          {success && <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: '8px 12px', marginBottom: 12, fontSize: 12, color: '#16a34a' }}>{success}</div>}

          {tab === 'role' && (
            <div>
              <p style={{ margin: '0 0 14px', fontSize: 12, color: '#64748b' }}>You can assign any role you currently hold to this member.</p>
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 5 }}>Role</label>
                <select value={selRole} onChange={e => setSelRole(e.target.value)} style={{ ...inp, cursor: 'pointer' }}>
                  <option value="">— select a role —</option>
                  {myRoles.map(r => <option key={r.role_id ?? r.id} value={r.role_id ?? r.id}>{r.display_name}{r.module_code ? ` · ${r.module_code}` : ''}</option>)}
                </select>
                {myRoles.length === 0 && <p style={{ margin: '6px 0 0', fontSize: 12, color: '#94a3b8' }}>You have no assignable roles.</p>}
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button onClick={onClose} style={{ padding: '8px 16px', borderRadius: 8, border: '1.5px solid #e2e8f0', background: '#fff', fontSize: 13, fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>Done</button>
                <button onClick={assignRole} disabled={!selRole || saving} style={{ padding: '8px 18px', borderRadius: 8, background: '#1a2b6b', color: '#fff', border: 'none', fontSize: 13, fontWeight: 600, cursor: !selRole || saving ? 'not-allowed' : 'pointer', opacity: !selRole || saving ? 0.5 : 1 }}>{saving ? 'Assigning…' : 'Assign Role'}</button>
              </div>
            </div>
          )}

          {tab === 'permission' && (
            <div>
              <p style={{ margin: '0 0 14px', fontSize: 12, color: '#64748b' }}>You can grant permissions you currently hold. Expires automatically.</p>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 5 }}>Permission</label>
                <select value={permCode} onChange={e => setPermCode(e.target.value)} style={{ ...inp, cursor: 'pointer' }}>
                  <option value="">— select —</option>
                  {Object.entries(permsByModule).map(([module, perms]) => (
                    <optgroup key={module} label={module}>
                      {perms.map(p => <option key={p.id} value={p.code}>{p.display_name ?? p.code}</option>)}
                    </optgroup>
                  ))}
                </select>
                {myPerms.length === 0 && <p style={{ margin: '6px 0 0', fontSize: 12, color: '#94a3b8' }}>No grantable permissions found.</p>}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 70px', gap: 10, marginBottom: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 5 }}>Reason <span style={{ color: '#dc2626' }}>*</span></label>
                  <input value={permReason} onChange={e => setPermReason(e.target.value)} placeholder="Why is this grant needed?" style={inp} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 5 }}>Days</label>
                  <input type="number" value={permDays} onChange={e => setPermDays(e.target.value)} min="1" max="90" style={inp} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button onClick={onClose} style={{ padding: '8px 16px', borderRadius: 8, border: '1.5px solid #e2e8f0', background: '#fff', fontSize: 13, fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>Done</button>
                <button onClick={grantPerm} disabled={!permCode || !permReason.trim() || saving} style={{ padding: '8px 18px', borderRadius: 8, background: '#1a2b6b', color: '#fff', border: 'none', fontSize: 13, fontWeight: 600, cursor: !permCode || !permReason.trim() || saving ? 'not-allowed' : 'pointer', opacity: !permCode || !permReason.trim() || saving ? 0.5 : 1 }}>{saving ? 'Granting…' : 'Grant Permission'}</button>
              </div>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}

export default function GroupsPage() {
  const { session } = useSession();
  const tid = session?.tenantId ?? '';
  const uid = session?.userId ?? '';
  const canCreateGroup = isAdmin(session);

  const [groups,      setGroups]      = useState<Group[]>([]);
  const [selGroup,    setSelGroup]    = useState<Group | null>(null);
  const [members,     setMembers]     = useState<Member[]>([]);
  const [groupRoles,  setGroupRoles]  = useState<Role[]>([]);
  const [allUsers,    setAllUsers]    = useState<User[]>([]);
  const [allRoles,    setAllRoles]    = useState<Role[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [loadingMem,  setLoadingMem]  = useState(false);
  const [loadingRole, setLoadingRole] = useState(false);
  const [error,       setError]       = useState('');
  const [showCreate,   setShowCreate]   = useState(false);
  const [showAdd,      setShowAdd]      = useState(false);
  const [showAssign,   setShowAssign]   = useState(false);
  const [grantTarget,  setGrantTarget]  = useState<Member | null>(null);
  const [actionBusy,   setActionBusy]   = useState<Record<string, boolean>>({});
  const setBusy = (key: string, val: boolean) => setActionBusy(b => ({ ...b, [key]: val }));

  const loadGroups = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [gr, ur, rr] = await Promise.all([
        tenantApi.groups.list(tid, uid) as Promise<{ data?: Group[] }>,
        tenantApi.users.list(tid, uid) as Promise<{ data?: User[] }>,
        tenantApi.roles.list(tid, uid) as Promise<{ data?: Role[] }>,
      ]);
      const gs = gr.data ?? [];
      setGroups(gs);
      setAllUsers(ur.data ?? []);
      setAllRoles((rr.data ?? []).filter(r => !r.is_system_role));
      if (gs.length && !selGroup) setSelGroup(gs[0]);
    } catch (e: unknown) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, [tid, uid]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { loadGroups(); }, [loadGroups]);

  const loadMembers = useCallback(async (gid?: string) => {
    if (!gid) return;
    setLoadingMem(true);
    try { const r = await tenantApi.groups.members.list(tid, uid, gid) as { data?: Member[] }; setMembers(r.data ?? []); }
    catch (e: unknown) { setError((e as Error).message); }
    finally { setLoadingMem(false); }
  }, [tid, uid]);

  const loadGroupRoles = useCallback(async (gid?: string) => {
    if (!gid) return;
    setLoadingRole(true);
    try { const r = await tenantApi.groups.roles.list(tid, uid, gid) as { data?: Role[] }; setGroupRoles(r.data ?? []); }
    catch (e: unknown) { setError((e as Error).message); }
    finally { setLoadingRole(false); }
  }, [tid, uid]);

  useEffect(() => { loadMembers(selGroup?.id); loadGroupRoles(selGroup?.id); }, [selGroup?.id, loadMembers, loadGroupRoles]);

  const canManageGroup = isAdmin(session) || members.some(m => m.user_id === uid && m.is_admin === true);
  const memberIds = new Set(members.map(m => m.user_id));
  const assignedRoleIds = new Set(groupRoles.map(r => r.role_id ?? r.id));
  const addableUsers = allUsers.filter(u => !memberIds.has(u.id) && u.is_active !== false);
  const assignableRoles = allRoles.filter(r => !assignedRoleIds.has(r.id));

  const handleToggleAdmin = async (member: Member) => {
    const key = `admin_${member.user_id}`;
    setBusy(key, true);
    try { await tenantApi.groups.members.setAdmin(tid, uid, selGroup!.id, member.user_id, !member.is_admin); await loadMembers(selGroup?.id); }
    catch (e: unknown) { setError((e as Error).message); }
    finally { setBusy(key, false); }
  };

  const handleRemoveMember = async (member: Member) => {
    if (!window.confirm(`Remove ${member.name ?? member.email} from this group?`)) return;
    const key = `remove_${member.user_id}`;
    setBusy(key, true);
    try { await tenantApi.groups.members.remove(tid, uid, selGroup!.id, member.user_id); await loadMembers(selGroup?.id); }
    catch (e: unknown) { setError((e as Error).message); }
    finally { setBusy(key, false); }
  };

  const handleRemoveRole = async (roleId: string, roleName: string) => {
    if (!window.confirm(`Remove role "${roleName}" from this group?`)) return;
    const key = `role_${roleId}`;
    setBusy(key, true);
    try { await tenantApi.groups.roles.remove(tid, uid, selGroup!.id, roleId); await loadGroupRoles(selGroup?.id); }
    catch (e: unknown) { setError((e as Error).message); }
    finally { setBusy(key, false); }
  };

  const handleDeleteGroup = async () => {
    if (!window.confirm(`Delete "${selGroup?.name}"? This will remove all members and role assignments.`)) return;
    try {
      await tenantApi.groups.delete(tid, uid, selGroup!.id);
      const next = groups.filter(g => g.id !== selGroup!.id);
      setGroups(next); setSelGroup(next[0] ?? null); setMembers([]); setGroupRoles([]);
    } catch (e: unknown) { setError((e as Error).message); }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      <div style={{ padding: '28px 32px 20px', borderBottom: '1px solid #e8ecf0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h1 style={{ margin: '0 0 4px', fontSize: 20, fontWeight: 700, color: '#0f1629' }}>Groups</h1>
            <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>{groups.length} group{groups.length !== 1 ? 's' : ''} · Organize team members and assign group-level roles.</p>
          </div>
          {canCreateGroup && (
            <button onClick={() => setShowCreate(true)} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '10px 18px', borderRadius: 9, background: '#1a2b6b', color: '#fff', border: 'none', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
              <span style={{ fontSize: 18, lineHeight: 1 }}>+</span> New Group
            </button>
          )}
        </div>
      </div>

      {error && (
        <div style={{ margin: '12px 32px', padding: '10px 14px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, fontSize: 13, color: '#dc2626' }}>
          {error} <button onClick={() => setError('')} style={{ marginLeft: 8, background: 'none', border: 'none', cursor: 'pointer', color: '#dc2626', fontSize: 13, fontWeight: 700 }}>✕</button>
        </div>
      )}

      {loading ? <Spinner /> : (
        <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
          {/* Left panel */}
          <div style={{ width: 256, flexShrink: 0, borderRight: '1px solid #e8ecf0', overflowY: 'auto', padding: '12px 10px' }}>
            {groups.length === 0 && <div style={{ padding: '32px 12px', textAlign: 'center', color: '#94a3b8', fontSize: 12 }}>No groups yet.{canCreateGroup ? ' Create one above.' : ''}</div>}
            {groups.map(g => {
              const active = selGroup?.id === g.id;
              return (
                <button key={g.id} onClick={() => { setSelGroup(g); setError(''); }} style={{ width: '100%', textAlign: 'left', padding: '11px 13px', borderRadius: 10, border: 'none', background: active ? '#1a2b6b' : 'transparent', cursor: 'pointer', marginBottom: 3 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                    <div style={{ width: 30, height: 30, borderRadius: 8, background: active ? 'rgba(255,255,255,0.15)' : '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: 14 }}>⊙</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: active ? '#fff' : '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{g.name}</div>
                      <div style={{ fontSize: 11, color: active ? '#93c5fd' : '#94a3b8', marginTop: 1 }}>{g.member_count != null ? `${g.member_count} member${g.member_count !== 1 ? 's' : ''}` : (g.description ?? '')}</div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right panel */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '24px 32px' }}>
            {selGroup ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
                  <div>
                    <h2 style={{ margin: '0 0 5px', fontSize: 18, fontWeight: 700, color: '#0f1629' }}>{selGroup.name}</h2>
                    {selGroup.description && <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>{selGroup.description}</p>}
                    <p style={{ margin: '5px 0 0', fontSize: 12, color: '#94a3b8' }}>
                      {members.length} member{members.length !== 1 ? 's' : ''}
                      {groupRoles.length > 0 && <> · {groupRoles.length} role{groupRoles.length !== 1 ? 's' : ''} assigned</>}
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {canManageGroup && (
                      <button onClick={() => setShowAdd(true)} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8, background: '#f8fafc', border: '1.5px solid #e2e8f0', fontSize: 12, fontWeight: 600, color: '#1a2b6b', cursor: 'pointer' }}>
                        <span style={{ fontSize: 16 }}>+</span> Add Member
                      </button>
                    )}
                    {canCreateGroup && <IconBtn onClick={handleDeleteGroup} title="Delete group" danger>✕</IconBtn>}
                  </div>
                </div>

                {/* Members table */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>Members <span style={{ fontWeight: 400, color: '#94a3b8', fontSize: 12 }}>{members.length}</span></div>
                </div>
                {loadingMem ? <Spinner size={22} /> : (
                  <div style={{ border: '1px solid #e8ecf0', borderRadius: 12, overflow: 'hidden', marginBottom: 32 }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                      <thead>
                        <tr style={{ background: '#f8fafc' }}>
                          {['Member', 'Email', 'Role', ...(canManageGroup ? ['Actions'] : [])].map(h => (
                            <th key={h} style={{ textAlign: h === 'Actions' ? 'right' : 'left', padding: '11px 20px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, borderBottom: '1px solid #e8ecf0' }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {members.map((m, i) => {
                          const isAdm = m.is_admin === true;
                          return (
                            <tr key={m.user_id} style={{ borderBottom: i < members.length - 1 ? '1px solid #f1f5f9' : 'none' }}>
                              <td style={{ padding: '13px 20px' }}><div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Avatar name={m.name} size={30} /><span style={{ fontWeight: 600, color: '#0f172a' }}>{m.name ?? '—'}</span></div></td>
                              <td style={{ padding: '13px 20px', color: '#64748b' }}>{m.email}</td>
                              <td style={{ padding: '13px 20px' }}>{isAdm ? <Badge label="Group Admin" color="#dbeafe" text="#1d4ed8" /> : <Badge label="Member" color="#f1f5f9" text="#64748b" />}</td>
                              {canManageGroup && (
                                <td style={{ padding: '13px 20px', textAlign: 'right' }}>
                                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4 }}>
                                    <IconBtn onClick={() => setGrantTarget(m)} title="Grant role or permission to this member">
                                      +
                                    </IconBtn>
                                    <IconBtn onClick={() => !actionBusy[`admin_${m.user_id}`] && handleToggleAdmin(m)} title={isAdm ? 'Revoke admin' : 'Make admin'}>
                                      {actionBusy[`admin_${m.user_id}`] ? '…' : (isAdm ? '★' : '☆')}
                                    </IconBtn>
                                    <IconBtn onClick={() => !actionBusy[`remove_${m.user_id}`] && handleRemoveMember(m)} title="Remove from group" danger>
                                      {actionBusy[`remove_${m.user_id}`] ? '…' : '×'}
                                    </IconBtn>
                                  </div>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                        {members.length === 0 && (
                          <tr><td colSpan={canManageGroup ? 4 : 3} style={{ padding: '40px 20px', textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>No members yet.{canManageGroup ? ' Click "Add Member" to invite someone.' : ''}</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Group Roles */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>Group Roles <span style={{ fontWeight: 400, color: '#94a3b8', fontSize: 12 }}>{groupRoles.length}</span></div>
                  {canManageGroup && (
                    <button onClick={() => setShowAssign(true)} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '7px 13px', borderRadius: 8, background: '#f8fafc', border: '1.5px solid #e2e8f0', fontSize: 12, fontWeight: 600, color: '#1a2b6b', cursor: 'pointer' }}>
                      <span style={{ fontSize: 15 }}>+</span> Assign Role
                    </button>
                  )}
                </div>
                <p style={{ margin: '0 0 16px', fontSize: 12, color: '#94a3b8' }}>Roles here are inherited by all group members.</p>
                {loadingRole ? <Spinner size={20} /> : groupRoles.length === 0 ? (
                  <div style={{ padding: '24px 20px', background: '#f8fafc', border: '1.5px dashed #e2e8f0', borderRadius: 12, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
                    No roles assigned to this group yet.{canManageGroup ? ' Click "Assign Role" to grant permissions.' : ''}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                    {groupRoles.map(r => (
                      <div key={r.id} style={{ background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: 12, padding: '13px 16px', minWidth: 180 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>{r.display_name}</div>
                            {r.module_code && <div style={{ fontSize: 10, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 }}>{r.module_code}</div>}
                          </div>
                          {canManageGroup && (
                            <button onClick={() => handleRemoveRole(r.role_id ?? r.id, r.display_name)} disabled={actionBusy[`role_${r.role_id ?? r.id}`]} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', fontSize: 14, opacity: actionBusy[`role_${r.role_id ?? r.id}`] ? 0.5 : 1, padding: 0 }}>✕</button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 12, color: '#94a3b8' }}>
                <span style={{ fontSize: 32 }}>⊙</span>
                <span style={{ fontSize: 13 }}>Select a group to view members and roles.</span>
              </div>
            )}
          </div>
        </div>
      )}

      {showCreate && <CreateGroupModal tid={tid} uid={uid} onClose={() => setShowCreate(false)} onDone={g => { setGroups(gs => [g, ...gs]); setSelGroup(g); setMembers([]); setGroupRoles([]); setShowCreate(false); }} />}
      {showAdd && selGroup && <AddMemberModal tid={tid} uid={uid} groupId={selGroup.id} addableUsers={addableUsers} onClose={() => setShowAdd(false)} onDone={() => { setShowAdd(false); loadMembers(selGroup.id); }} />}
      {showAssign && selGroup && <AssignRoleModal tid={tid} uid={uid} groupId={selGroup.id} assignableRoles={assignableRoles} onClose={() => setShowAssign(false)} onDone={() => { setShowAssign(false); loadGroupRoles(selGroup.id); }} />}
      {grantTarget && selGroup && (
        <GrantMemberAccessModal
          tid={tid} uid={uid}
          groupId={selGroup.id}
          member={grantTarget}
          onClose={() => setGrantTarget(null)}
          onDone={() => { setGrantTarget(null); loadMembers(selGroup.id); }}
        />
      )}
    </div>
  );
}

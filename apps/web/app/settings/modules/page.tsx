'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession, isAdmin } from '@arth/hooks';
import { tenantApi } from '@/lib/client/api';

interface ModRow { id: string; code: string; display_name: string; isChild: boolean; parentCode?: string; children?: ModRow[]; }

const MODULE_ICONS: Record<string, string> = {
  pulse: '◈', 'pulse/called': '◉', 'pulse/workable': '◌',
  erp: '⊞', portfolio: '◎', tft: '⊟', notes: '⊕', verifications: '✓', workflow: '⊛', settings: '⚙',
};

function flattenTree(tree: ModRow[]): ModRow[] {
  const rows: ModRow[] = [];
  for (const m of (tree ?? [])) {
    rows.push({ ...m, isChild: false });
    for (const c of (m.children ?? [])) {
      rows.push({ ...c, isChild: true, parentCode: m.code });
    }
  }
  return rows;
}

function Spinner() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}>
      <div style={{ width: 28, height: 28, border: '2.5px solid #e2e8f0', borderTopColor: '#1a2b6b', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}

export default function ModulesPage() {
  const { session } = useSession();
  const tid        = session?.tenantId ?? '';
  const uid        = session?.userId   ?? '';
  const canManage  = isAdmin(session);

  const [modules,      setModules]      = useState<ModRow[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState('');
  const [confirming,   setConfirming]   = useState<string | null>(null); // module code
  const [disabling,    setDisabling]    = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const r = await tenantApi.modules.tenantList(tid, uid) as { data?: ModRow[] };
      setModules(flattenTree(r.data ?? []));
    } catch (e: unknown) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, [tid, uid]);

  useEffect(() => { load(); }, [load]);

  const handleDisable = async (code: string) => {
    const isChild = modules.find(m => m.code === code)?.isChild ?? false;
    setDisabling(code);
    setConfirming(null);
    try {
      await tenantApi.modules.disable(tid, uid, code);
      // For a parent module, also remove its children; for a sub-module, remove only itself.
      setModules(prev => isChild
        ? prev.filter(m => m.code !== code)
        : prev.filter(m => m.code !== code && m.parentCode !== code)
      );
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setDisabling(null);
    }
  };

  const rootCount = modules.filter(m => !m.isChild).length;

  return (
    <div style={{ padding: '32px 40px', maxWidth: 760, fontFamily: 'inherit' }}>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 28 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#0f172a', letterSpacing: -0.4 }}>Modules</h1>
          <p style={{ margin: '6px 0 0', fontSize: 13.5, color: '#64748b' }}>
            {canManage
              ? 'Manage active modules for your workspace. Deactivated modules can only be re-enabled by a system administrator.'
              : 'Modules currently active in your workspace. Contact a system administrator to enable or disable modules.'}
          </p>
        </div>
        {rootCount > 0 && (
          <span style={{ fontSize: 12, color: '#15803d', background: '#dcfce7', padding: '4px 10px', borderRadius: 20, fontWeight: 600, whiteSpace: 'nowrap' }}>
            {rootCount} active
          </span>
        )}
      </div>

      {error && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '12px 16px', marginBottom: 20, color: '#dc2626', fontSize: 13 }}>
          {error}
        </div>
      )}

      {loading ? <Spinner /> : modules.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 20px', color: '#94a3b8', fontSize: 13.5 }}>
          No modules enabled for this workspace.
        </div>
      ) : (
        <div style={{ border: '1px solid #e2e8f0', borderRadius: 12, overflow: 'hidden' }}>
          {/* Table header */}
          <div style={{ padding: '10px 20px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center' }}>
            <div style={{ flex: 1, fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.8 }}>Module</div>
            {canManage && (
              <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.8 }}>Action</div>
            )}
          </div>

          {modules.map((mod, i) => {
            const isLast        = i === modules.length - 1;
            const nextMod       = modules[i + 1];
            const isLastOfGroup = mod.isChild && (!nextMod || !nextMod.isChild);
            const isConfirming  = confirming === mod.code;
            const isDisabling   = disabling === mod.code;

            return (
              <div key={mod.code} style={{
                borderBottom: isLast ? 'none' : isLastOfGroup ? '1px solid #e2e8f0' : '1px solid #f1f5f9',
                background: mod.isChild ? '#fafbfd' : '#fff',
              }}>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: mod.isChild ? '10px 20px 10px 0' : '14px 20px',
                  paddingLeft: mod.isChild ? 0 : 20,
                  gap: 10,
                }}>
                  {/* Icon + label */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, paddingLeft: mod.isChild ? 36 : 0 }}>
                    {mod.isChild && <span style={{ color: '#cbd5e1', fontSize: 12, marginLeft: -12, marginRight: -2 }}>└</span>}
                    <span style={{ fontSize: mod.isChild ? 13 : 15, color: '#94a3b8', flexShrink: 0 }}>
                      {MODULE_ICONS[mod.code] ?? (mod.isChild ? '·' : '▦')}
                    </span>
                    <div>
                      <span style={{ fontSize: mod.isChild ? 12.5 : 13.5, fontWeight: mod.isChild ? 500 : 600, color: mod.isChild ? '#475569' : '#1e293b' }}>
                        {mod.display_name}
                      </span>
                      {mod.isChild && (
                        <code style={{ marginLeft: 7, fontSize: 10, color: '#94a3b8', background: '#f1f5f9', padding: '1px 5px', borderRadius: 4 }}>
                          {mod.code}
                        </code>
                      )}
                    </div>
                    <span style={{ fontSize: 11, color: '#15803d', background: '#dcfce7', padding: '2px 8px', borderRadius: 12, fontWeight: 600, marginLeft: 4 }}>
                      Active
                    </span>
                  </div>

                  {/* Deactivate — tenant admin only */}
                  {canManage && (
                    <div style={{ flexShrink: 0, marginLeft: 12 }}>
                      {isConfirming ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontSize: 12, color: '#92400e', background: '#fef3c7', border: '1px solid #fde68a', borderRadius: 6, padding: '4px 10px', fontWeight: 500 }}>
                            {mod.isChild ? 'Disable this sub-module?' : 'Disable and all sub-modules?'}
                          </span>
                          <button
                            onClick={() => handleDisable(mod.code)}
                            disabled={!!isDisabling}
                            style={{ padding: '5px 12px', borderRadius: 6, border: 'none', background: '#dc2626', color: '#fff', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
                          >
                            Confirm
                          </button>
                          <button
                            onClick={() => setConfirming(null)}
                            style={{ padding: '5px 10px', borderRadius: 6, border: '1px solid #e2e8f0', background: '#fff', fontSize: 12, fontWeight: 500, cursor: 'pointer', color: '#374151' }}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirming(mod.code)}
                          disabled={!!isDisabling}
                          style={{
                            padding: '5px 14px',
                            borderRadius: 6,
                            border: '1px solid #fca5a5',
                            background: isDisabling ? '#f9fafb' : '#fff5f5',
                            color: isDisabling ? '#94a3b8' : '#dc2626',
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: isDisabling ? 'not-allowed' : 'pointer',
                          }}
                        >
                          {isDisabling ? 'Deactivating…' : 'Deactivate'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Re-enable note for admins */}
      {canManage && modules.length > 0 && (
        <p style={{ marginTop: 16, fontSize: 12, color: '#94a3b8' }}>
          Deactivated modules can only be re-enabled by a system administrator.
        </p>
      )}
    </div>
  );
}

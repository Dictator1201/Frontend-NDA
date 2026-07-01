'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession, isAdmin } from '@arth/hooks';
import { tenantApi } from '@/lib/client/api';
import { toLogin } from '@/lib/client/auth-session';

function parseUA(ua = '') {
  if (!ua) return 'Unknown device';
  if (/mobile|android|iphone|ipad/i.test(ua)) {
    if (/iphone/i.test(ua)) return 'iPhone';
    if (/ipad/i.test(ua)) return 'iPad';
    if (/android/i.test(ua)) return 'Android device';
    return 'Mobile device';
  }
  let browser = 'Unknown browser';
  if (/edg\//i.test(ua)) browser = 'Edge';
  else if (/chrome\//i.test(ua)) browser = 'Chrome';
  else if (/firefox\//i.test(ua)) browser = 'Firefox';
  else if (/safari\//i.test(ua)) browser = 'Safari';
  let os = '';
  if (/windows nt/i.test(ua)) os = ' on Windows';
  else if (/mac os x/i.test(ua)) os = ' on macOS';
  else if (/linux/i.test(ua)) os = ' on Linux';
  return `${browser}${os}`;
}

function fmtDate(iso?: string) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch { return iso; }
}

interface SessionRow { id: string; user_agent?: string; ip_address?: string; created_at?: string; expires_at?: string; }

export default function SessionsPage() {
  const { session } = useSession();
  const tid = session?.tenantId ?? '';
  const uid = session?.userId ?? '';
  const canManage = isAdmin(session);

  const [sessions,    setSessions]    = useState<SessionRow[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState('');
  const [revoking,    setRevoking]    = useState<string | null>(null);
  const [confirming,  setConfirming]  = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const r = await tenantApi.auth.sessions.list(tid, uid) as { data?: SessionRow[] };
      setSessions(r.data ?? []);
    } catch (e: unknown) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, [tid, uid]);

  useEffect(() => { load(); }, [load]);

  const revoke = async (sid: string) => {
    if (revoking) return;
    setRevoking(sid);
    try {
      await tenantApi.auth.sessions.revoke(tid, uid, sid);
      setSessions(prev => prev.filter(s => s.id !== sid));
    } catch (e: unknown) { setError((e as Error).message); }
    finally { setRevoking(null); }
  };

  const revokeAll = async () => {
    setConfirming(false);
    setRevoking('__all__');
    try {
      await tenantApi.auth.sessions.revokeAll(tid, uid);
      toLogin();
    } catch (e: unknown) {
      setError((e as Error).message);
      setRevoking(null);
    }
  };

  return (
    <div style={{ padding: '32px 40px', maxWidth: 860, fontFamily: 'inherit' }}>
      <div style={{ fontSize: 22, fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>Active Sessions</div>
      <div style={{ fontSize: 13, color: '#64748b', marginBottom: 28 }}>
        {canManage ? 'All active devices signed into this account. Revoking a session will sign out that device immediately.' : 'Active devices for this account.'}
      </div>

      {error && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '10px 14px', marginBottom: 18, fontSize: 13, color: '#dc2626' }}>{error}</div>
      )}

      {loading ? (
        <div style={{ color: '#94a3b8', fontSize: 13 }}>Loading sessions…</div>
      ) : sessions.length === 0 ? (
        <div style={{ color: '#94a3b8', fontSize: 13 }}>No active sessions found.</div>
      ) : (
        <>
          <div style={{ marginBottom: 24 }}>
            {sessions.map((s, i) => {
              const isCurrent = i === 0;
              return (
                <div key={s.id} style={{ border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden', marginBottom: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px' }}>
                    <div style={{ width: 38, height: 38, borderRadius: 9, background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0 }}>
                      {/mobile|android|iphone|ipad/i.test(s.user_agent ?? '') ? '📱' : '💻'}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 600, color: '#0f172a' }}>
                        {parseUA(s.user_agent)}
                        {isCurrent && <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 4, fontSize: 10.5, fontWeight: 700, background: '#dbeafe', color: '#1d4ed8', marginLeft: 8, verticalAlign: 'middle' }}>Current</span>}
                      </div>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                        {s.ip_address ? `${s.ip_address} · ` : ''}
                        Signed in {fmtDate(s.created_at)}
                        {s.expires_at ? ` · Expires ${fmtDate(s.expires_at)}` : ''}
                      </div>
                    </div>
                    {canManage && (
                      <button
                        style={{ padding: '6px 14px', borderRadius: 6, border: '1px solid #fca5a5', background: (revoking === s.id || isCurrent) ? '#f9fafb' : '#fff5f5', color: (revoking === s.id || isCurrent) ? '#94a3b8' : '#dc2626', fontSize: 12, fontWeight: 600, cursor: (revoking === s.id || isCurrent) ? 'not-allowed' : 'pointer' }}
                        disabled={revoking === s.id || isCurrent}
                        onClick={() => revoke(s.id)}
                      >
                        {revoking === s.id ? 'Revoking…' : isCurrent ? 'Current' : 'Revoke'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {canManage && (
            <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 20, display: 'flex', alignItems: 'center', gap: 14 }}>
              {confirming ? (
                <>
                  <span style={{ fontSize: 13, color: '#dc2626', fontWeight: 500 }}>This will sign you out of all devices. Continue?</span>
                  <button style={{ padding: '8px 16px', borderRadius: 7, border: 'none', background: '#dc2626', color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }} onClick={revokeAll} disabled={revoking === '__all__'}>
                    {revoking === '__all__' ? 'Revoking…' : 'Yes, revoke all'}
                  </button>
                  <button style={{ padding: '8px 16px', borderRadius: 7, border: '1px solid #e2e8f0', background: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer', color: '#374151' }} onClick={() => setConfirming(false)}>
                    Cancel
                  </button>
                </>
              ) : (
                <button style={{ padding: '9px 18px', borderRadius: 7, border: '1px solid #fca5a5', background: '#fff5f5', color: '#dc2626', fontSize: 13, fontWeight: 600, cursor: 'pointer' }} onClick={() => setConfirming(true)}>
                  Revoke all sessions
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

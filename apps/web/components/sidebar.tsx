'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useSession } from '@arth/hooks';
import { tenantApi } from '@/lib/client/api';
import NavLinks from '@/components/nav-links';

export default function Sidebar({
  isExpanded = true,
  onToggle,
}: {
  isExpanded?: boolean;
  onToggle?: () => void;
}) {
  const router     = useRouter();
  const pathname   = usePathname();
  const { session, setSession } = useSession();

  const isSettingsActive = pathname.startsWith('/settings');

  async function handleSignOut() {
    try {
      if (session) await tenantApi.auth.logout(session.tenantId, session.userId);
    } catch { /* still clear local state */ }
    setSession(null);
    router.replace('/login');
  }

  return (
    <aside className="flex flex-col h-screen">
      {/* ── Brand ─────────────────────────────────────────────────────── */}
      <div
        className={`flex items-center gap-3 px-4 pt-5 pb-4 ${!isExpanded ? 'flex-col justify-center' : ''}`}
        style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}
      >
        {/* Arth mark */}
        <div
          className="w-9 h-9 rounded-[8px] flex items-center justify-center shrink-0"
          style={{ background: '#14234B', border: '1px solid rgba(200,165,58,0.35)' }}
        >
          <svg width="20" height="20" viewBox="0 0 80 80" fill="none">
            <rect x="8"  y="10" width="36" height="4"  rx="2" fill="#fff"/>
            <rect x="12" y="14" width="3"  height="18"        fill="#fff"/>
            <rect x="20" y="14" width="3"  height="24"        fill="#fff"/>
            <rect x="28" y="14" width="3"  height="18"        fill="#fff"/>
            <polygon points="36,14 46,28 36,42"                fill="#C8A53A"/>
          </svg>
        </div>

        {isExpanded && (
          <div className="flex-1 min-w-0">
            <span className="text-white font-bold text-[15px] tracking-tight leading-none block">Arth</span>
            <p className="text-[9px] font-semibold mt-1 tracking-[0.22em] uppercase"
              style={{ color: 'rgba(200,165,58,0.55)' }}>
              A Stride Product
            </p>
          </div>
        )}

        {onToggle && (
          <button
            onClick={onToggle}
            aria-label={isExpanded ? 'Collapse sidebar' : 'Expand sidebar'}
            className={`shrink-0 w-6 h-6 rounded-md flex items-center justify-center transition-colors hover:bg-white/10 ${!isExpanded ? '' : 'ml-auto'}`}
            style={{ color: 'rgba(148,163,184,0.45)' }}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d={isExpanded ? 'M15 19l-7-7 7-7' : 'M9 5l7 7-7 7'} />
            </svg>
          </button>
        )}
      </div>

      {/* ── Core navigation ───────────────────────────────────────────── */}
      <nav className="flex flex-col flex-1 overflow-y-auto py-2 scrollbar-none">
        <NavLinks isExpanded={isExpanded} />

        {/* Settings — gated to tenant admin and group admin only */}
        {(session?.isTenantAdmin || session?.isGroupAdmin) && (
          <div className="mt-2 mx-2 space-y-px">
            {isExpanded && (
              <p className="px-3 pb-1 pt-3 text-[9px] font-bold uppercase tracking-[0.14em]"
                style={{ color: 'rgba(148,163,184,0.35)' }}>
                Admin
              </p>
            )}
            <Link
              href="/settings/members"
              title={!isExpanded ? 'Settings' : undefined}
              className={`relative flex items-center gap-2.5 px-3 py-2.5 text-[13px] font-medium transition-all duration-150 rounded-[8px] ${!isExpanded ? 'justify-center' : ''}`}
              style={isSettingsActive
                ? { color: '#fff', background: 'rgba(59,69,160,0.16)', boxShadow: 'inset 0 0 0 1px rgba(59,69,160,0.22)' }
                : { color: 'rgba(148,163,184,0.75)' }}
              onMouseEnter={(e) => {
                if (!isSettingsActive) {
                  (e.currentTarget as HTMLElement).style.color      = 'rgba(255,255,255,0.9)';
                  (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.05)';
                }
              }}
              onMouseLeave={(e) => {
                if (!isSettingsActive) {
                  (e.currentTarget as HTMLElement).style.color      = 'rgba(148,163,184,0.75)';
                  (e.currentTarget as HTMLElement).style.background = 'transparent';
                }
              }}
            >
              {isSettingsActive && (
                <span
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full"
                  style={{ background: 'linear-gradient(180deg, #5C62B0 0%, #3B45A0 100%)' }}
                />
              )}
              <div className="w-5 h-5 flex items-center justify-center shrink-0"
                style={{ opacity: isSettingsActive ? 1 : 0.5 }}>
                <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
                    d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              {isExpanded && <span className="flex-1 text-left whitespace-nowrap">Settings</span>}
            </Link>
          </div>
        )}
      </nav>

      {/* ── Footer: user chip + sign-out ──────────────────────────────── */}
      <div className="py-3 mx-2" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
        {isExpanded && session && (
          <div className="px-3 pb-3 flex items-center gap-2.5">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center text-white text-[11px] font-bold shrink-0"
              style={{ background: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)' }}
            >
              {(session.name || session.email || '?')
                .split(' ').map((w: string) => w[0]).join('').toUpperCase().slice(0, 2)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[12px] font-semibold truncate" style={{ color: '#e2e8f0' }}>
                {session.name || session.email}
              </p>
              <p className="text-[10px] truncate" style={{ color: 'rgba(148,163,184,0.5)' }}>
                {session.isTenantAdmin ? 'Admin' : 'Member'}
              </p>
            </div>
          </div>
        )}

        <button
          onClick={handleSignOut}
          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[8px] text-[13px] font-medium transition-all duration-150 ${!isExpanded ? 'justify-center' : ''}`}
          style={{ color: 'rgba(148,163,184,0.6)' }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLElement).style.color      = 'rgba(255,255,255,0.85)';
            (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.04)';
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLElement).style.color      = 'rgba(148,163,184,0.6)';
            (e.currentTarget as HTMLElement).style.background = 'transparent';
          }}
        >
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
              d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          {isExpanded && <span>Sign out</span>}
        </button>
      </div>
    </aside>
  );
}

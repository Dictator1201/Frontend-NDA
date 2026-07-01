'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession, isAdmin, isAdminOrGroup } from '@arth/hooks';
import type { TenantSession } from '@arth/hooks';
import { signOut } from '@/lib/client/auth-session';

// ── Design tokens ────────────────────────────────────────────────────
const T = {
  sidebar:            '#0D1524',
  sidebarBorder:      'rgba(255,255,255,0.07)',
  activeItem:         'rgba(30,58,138,0.45)',
  activeItemBorder:   'rgba(59,130,246,0.25)',
  textOnDark:         '#e2e8f0',
  textMuted:          '#475569',
  textSub:            '#64748b',
  accent:             '#3b82f6',
  orange:             '#F07222',
  navy:               '#14234B',
  contentBg:          '#F0F2F8',
  contentBorder:      '#E2E8F0',
  white:              '#ffffff',
};

// ── Inline SVG icons ─────────────────────────────────────────────────
function Icon({ active, children }: { active: boolean; children: React.ReactNode }) {
  return (
    <svg
      width="15" height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke={active ? '#93c5fd' : T.textSub}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0, marginTop: 1 }}
    >
      {children}
    </svg>
  );
}

function MembersIcon({ active }: { active: boolean }) {
  return (
    <Icon active={active}>
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
      <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
    </Icon>
  );
}

function RolesIcon({ active }: { active: boolean }) {
  return (
    <Icon active={active}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
    </Icon>
  );
}

function GroupsIcon({ active }: { active: boolean }) {
  return (
    <Icon active={active}>
      <rect x="2" y="7" width="20" height="14" rx="2"/>
      <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>
    </Icon>
  );
}

function SessionsIcon({ active }: { active: boolean }) {
  return (
    <Icon active={active}>
      <rect x="2" y="3" width="20" height="14" rx="2"/>
      <path d="M8 21h8M12 17v4"/>
    </Icon>
  );
}

function ModulesIcon({ active }: { active: boolean }) {
  return (
    <Icon active={active}>
      <rect x="3" y="3" width="7" height="7" rx="1"/>
      <rect x="14" y="3" width="7" height="7" rx="1"/>
      <rect x="3" y="14" width="7" height="7" rx="1"/>
      <rect x="14" y="14" width="7" height="7" rx="1"/>
    </Icon>
  );
}

function SignOutIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
      <polyline points="16 17 21 12 16 7"/>
      <line x1="21" y1="12" x2="9" y2="12"/>
    </svg>
  );
}

// ── Nav config ────────────────────────────────────────────────────────
type NavItem = {
  href: string;
  label: string;
  desc: string;
  Icon: React.ComponentType<{ active: boolean }>;
  requireAdmin?: boolean;
  requireAdminOrGroup?: boolean;
};

const NAV: NavItem[] = [
  {
    href:              '/settings/members',
    label:             'Members',
    desc:              'Invite teammates · assign roles · manage seats',
    Icon:              MembersIcon,
    requireAdminOrGroup: true,
  },
  {
    href:              '/settings/roles',
    label:             'Roles & Permissions',
    desc:              'Default roles · permission matrix',
    Icon:              RolesIcon,
    requireAdmin:      true,
  },
  {
    href:              '/settings/groups',
    label:             'Groups',
    desc:              'Organize members into teams',
    Icon:              GroupsIcon,
    requireAdmin:      true,
  },
  {
    href:              '/settings/sessions',
    label:             'Sessions',
    desc:              'Active devices · revoke access',
    Icon:              SessionsIcon,
    requireAdminOrGroup: true,
  },
  {
    href:              '/settings/modules',
    label:             'Modules',
    desc:              'Active modules in your workspace',
    Icon:              ModulesIcon,
    requireAdminOrGroup: true,
  },
];

// ── Sidebar components ────────────────────────────────────────────────
function NavLink({ item }: { item: NavItem }) {
  const pathname = usePathname();
  const active = pathname === item.href || pathname.startsWith(item.href + '/');

  return (
    <Link
      href={item.href}
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 11,
        padding: '9px 10px',
        borderRadius: 8,
        textDecoration: 'none',
        background: active ? T.activeItem : 'transparent',
        border: `1px solid ${active ? T.activeItemBorder : 'transparent'}`,
        marginBottom: 2,
      }}
    >
      <item.Icon active={active} />
      <div>
        <div style={{ fontSize: 12.5, fontWeight: active ? 600 : 500, color: active ? T.textOnDark : '#94a3b8', lineHeight: 1.3 }}>
          {item.label}
        </div>
        <div style={{ fontSize: 10.5, color: active ? '#7fb3ff' : T.textMuted, marginTop: 2, lineHeight: 1.4 }}>
          {item.desc}
        </div>
      </div>
    </Link>
  );
}

function UserWidget({ session }: { session: TenantSession }) {
  const initials = (session.name || session.email || '?')
    .split(' ').map((w: string) => w[0]).join('').toUpperCase().slice(0, 2);

  return (
    <div style={{ padding: '12px 14px', borderBottom: `1px solid ${T.sidebarBorder}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {/* Avatar */}
        <div style={{
          width: 32, height: 32, borderRadius: 8,
          background: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 12, fontWeight: 700, color: '#fff',
          letterSpacing: 0.5, flexShrink: 0,
        }}>
          {initials}
        </div>
        {/* Name + role */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12.5, fontWeight: 600, color: T.textOnDark, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {session.name || session.email}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 3 }}>
            <div style={{
              width: 6, height: 6, borderRadius: '50%',
              background: session.isTenantAdmin ? '#22c55e' : '#f59e0b',
              flexShrink: 0,
            }} />
            <span style={{ fontSize: 10, color: T.textSub, fontWeight: 600, letterSpacing: 0.4, textTransform: 'uppercase' }}>
              {session.isTenantAdmin ? 'Admin' : 'Member'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Sidebar() {
  const { session } = useSession();

  const admin      = isAdmin(session);
  const adminOrGrp = isAdminOrGroup(session);
  const visibleNav = NAV.filter(item => {
    if (item.requireAdmin)        return admin;
    if (item.requireAdminOrGroup) return adminOrGrp;
    return true;
  });

  async function handleLogout() {
    if (!session) return;
    await signOut();
  }

  return (
    <aside style={{
      width: 240,
      background: T.sidebar,
      display: 'flex',
      flexDirection: 'column',
      height: '100vh',
      position: 'sticky',
      top: 0,
      flexShrink: 0,
      borderRight: `1px solid ${T.sidebarBorder}`,
    }}>
      {/* ── Brand ──────────────────────────────── */}
      <div style={{ padding: '15px 14px 13px', borderBottom: `1px solid ${T.sidebarBorder}` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 30, height: 30, borderRadius: 8,
            background: T.navy,
            border: '1.5px solid rgba(255,255,255,0.12)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0,
          }}>
            {/* Arth mark */}
            <svg width="16" height="16" viewBox="0 0 80 80" fill="none">
              <rect x="8" y="10" width="36" height="4" rx="2" fill="#fff"/>
              <rect x="12" y="14" width="3" height="18" fill="#fff"/>
              <rect x="20" y="14" width="3" height="24" fill="#fff"/>
              <rect x="28" y="14" width="3" height="18" fill="#fff"/>
              <polygon points="36,14 46,28 36,42" fill="#F07222"/>
            </svg>
          </div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 800, color: '#f0f4ff', letterSpacing: -0.4, lineHeight: 1 }}>Arth</div>
            <div style={{ fontSize: 9, color: '#334155', fontWeight: 700, letterSpacing: 0.9, textTransform: 'uppercase', marginTop: 2 }}>A Stride Product</div>
          </div>
        </div>
      </div>

      {/* ── User widget ─────────────────────────── */}
      {session && <UserWidget session={session} />}

      {/* ── Navigation ──────────────────────────── */}
      <nav style={{ flex: 1, padding: '10px 8px', overflowY: 'auto' }}>
        {/* Back to workspace */}
        <Link href="/dashboard/portfolio" style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '6px 10px 8px', marginBottom: 6, textDecoration: 'none', color: T.textMuted, fontSize: 11.5, borderBottom: `1px solid ${T.sidebarBorder}` }}>
          <span style={{ fontSize: 12 }}>←</span> Back to Dashboard
        </Link>
        <div style={{ fontSize: 9.5, fontWeight: 700, color: '#1e293b', textTransform: 'uppercase', letterSpacing: 1.1, padding: '8px 8px 8px' }}>
          Settings
        </div>
        {visibleNav.map(item => (
          <NavLink key={item.href} item={item} />
        ))}
      </nav>

      {/* ── Footer ──────────────────────────────── */}
      <div style={{ padding: '10px 12px 14px', borderTop: `1px solid ${T.sidebarBorder}` }}>
        {session?.tenantSlug && (
          <div style={{ fontSize: 9.5, color: '#1e293b', fontWeight: 700, letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, padding: '0 2px' }}>
            {session.tenantSlug}
          </div>
        )}
        <button
          onClick={handleLogout}
          style={{
            display: 'flex', alignItems: 'center', gap: 8,
            background: 'none', border: 'none', cursor: 'pointer',
            color: T.textMuted, fontSize: 12.5, padding: '6px 8px',
            borderRadius: 6, width: '100%', textAlign: 'left',
          }}
          onMouseEnter={e => { e.currentTarget.style.color = '#94a3b8'; e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}
          onMouseLeave={e => { e.currentTarget.style.color = T.textMuted;  e.currentTarget.style.background = 'none'; }}
        >
          <SignOutIcon />
          Sign out
        </button>
      </div>
    </aside>
  );
}

// ── Shell ─────────────────────────────────────────────────────────────
export default function SettingsShell({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      display: 'flex',
      height: '100vh',
      background: T.contentBg,
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
    }}>
      <Sidebar />
      <main style={{ flex: 1, overflow: 'auto', background: T.white }}>
        {children}
      </main>
    </div>
  );
}

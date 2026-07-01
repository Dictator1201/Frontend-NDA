'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { useSession } from '@arth/hooks';
import type { Module } from '@arth/hooks';

// ── Known route + icon overrides ─────────────────────────────────────────────
// Any module code NOT listed here falls back to /dashboard/wip/<code>
// and gets the generic grid icon.

interface ModuleMeta {
  href: string;
  icon: React.ReactNode;
}

const ICON_PIPELINE = (
  <svg className="w-[18px] h-[18px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
      d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
  </svg>
);
const ICON_PORTFOLIO = (
  <svg className="w-[18px] h-[18px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
      d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
  </svg>
);
const ICON_ERP = (
  <svg className="w-[18px] h-[18px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
      d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
  </svg>
);
const ICON_NOTES = (
  <svg className="w-[18px] h-[18px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
      d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
  </svg>
);
const ICON_TFT = (
  <svg className="w-[18px] h-[18px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
      d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  </svg>
);
const ICON_VERIFICATIONS = (
  <svg className="w-[18px] h-[18px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
      d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
  </svg>
);
const ICON_WORKFLOW = (
  <svg className="w-[18px] h-[18px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
      d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
  </svg>
);
const ICON_SETTINGS = (
  <svg className="w-[18px] h-[18px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
      d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
  </svg>
);
const ICON_NDA = (
  <svg className="w-[18px] h-[18px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
      d="M9 12l2 2 4-4m1 7H8a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V17a2 2 0 01-2 2z" />
  </svg>
);
const ICON_GENERIC = (
  <svg className="w-[18px] h-[18px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
      d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
  </svg>
);

// Sub-item icons (smaller)
const makeSubIcon = (path: string) => (
  <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d={path} />
  </svg>
);

const MODULE_META: Record<string, ModuleMeta> = {
  'pulse':                  { href: '/dashboard/pipeline',              icon: ICON_PIPELINE },
  'pulse/called':           { href: '/dashboard/pipeline/investments',  icon: makeSubIcon('M13 7h8m0 0v8m0-8l-8 8-4-4-6 6') },
  'pulse/workable':         { href: '/dashboard/pipeline/fundraise',    icon: makeSubIcon('M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z') },
  'pulse/fundraise':        { href: '/dashboard/pipeline/fundraise',    icon: makeSubIcon('M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z') },
  'portfolio':              { href: '/dashboard/portfolio',             icon: ICON_PORTFOLIO },
  'erp':                    { href: '/dashboard/wip/erp',              icon: ICON_ERP },
  'erp/irl':                { href: '/dashboard/wip/erp/irl',          icon: makeSubIcon('M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z') },
  'erp/approval-workflow':  { href: '/dashboard/wip/erp/approval-workflow', icon: makeSubIcon('M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4') },
  'erp/deal-note':          { href: '/dashboard/wip/erp/deal-note',    icon: makeSubIcon('M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z') },
  'erp/ic':                 { href: '/dashboard/wip/erp/ic',           icon: makeSubIcon('M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z') },
  'tft':                    { href: '/dashboard/wip/tft',              icon: ICON_TFT },
  'notes':                  { href: '/dashboard/wip/notes',            icon: ICON_NOTES },
  'verifications':          { href: '/dashboard/wip/verifications',    icon: ICON_VERIFICATIONS },
  'workflow':               { href: '/dashboard/wip/workflow',         icon: ICON_WORKFLOW },
  'nda':                    { href: '/dashboard/nda',                  icon: ICON_NDA },
  'settings':               { href: '/settings',                       icon: ICON_SETTINGS },
};

function moduleHref(code: string): string {
  return MODULE_META[code]?.href ?? `/dashboard/wip/${code}`;
}

function moduleIcon(code: string, isChild = false): React.ReactNode {
  if (MODULE_META[code]?.icon) return MODULE_META[code].icon;
  return isChild ? makeSubIcon('M4 6h16M4 10h16M4 14h16M4 18h16') : ICON_GENERIC;
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function NavLinks({ isExpanded = true }: { isExpanded?: boolean }) {
  const pathname = usePathname();
  const { session } = useSession();
  const [openModules, setOpenModules] = useState<Set<string>>(new Set());

  // Auto-open parent whose href is an ancestor of the current path
  useEffect(() => {
    if (!session?.modules) return;
    const toOpen = new Set<string>();
    for (const m of session.modules) {
      if (m.children?.length) {
        const href = moduleHref(m.code);
        if (pathname.startsWith(href)) toOpen.add(m.code);
      }
    }
    setOpenModules(toOpen);
  }, [pathname, session?.modules]);

  // Collapse all children when sidebar collapses
  useEffect(() => {
    if (!isExpanded) setOpenModules(new Set());
  }, [isExpanded]);

  const toggleOpen = (code: string) => {
    setOpenModules((prev) => {
      const next = new Set(prev);
      next.has(code) ? next.delete(code) : next.add(code);
      return next;
    });
  };

  const modules = session?.modules ?? [];

  return (
    <div className="flex flex-col w-full">
      <nav className="py-4">
        {isExpanded && (
          <p
            className="px-4 mb-1.5 text-[9px] font-bold uppercase tracking-[0.14em]"
            style={{ color: 'rgba(148,163,184,0.35)' }}
          >
            MODULES
          </p>
        )}
        <ul className="space-y-px">
          {modules.map((mod) => (
            <ModuleItem
              key={mod.code}
              mod={mod}
              pathname={pathname}
              isExpanded={isExpanded}
              isOpen={openModules.has(mod.code)}
              onToggle={() => toggleOpen(mod.code)}
            />
          ))}
        </ul>
      </nav>
    </div>
  );
}

// ── ModuleItem ────────────────────────────────────────────────────────────────

function ModuleItem({
  mod, pathname, isExpanded, isOpen, onToggle,
}: {
  mod: Module;
  pathname: string;
  isExpanded: boolean;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const href = moduleHref(mod.code);
  const hasChildren = (mod.children?.length ?? 0) > 0;
  const isActive = pathname === href || pathname.startsWith(href + '/');

  const baseStyle: React.CSSProperties = isActive
    ? { color: '#fff', background: 'rgba(59,69,160,0.16)', boxShadow: 'inset 0 0 0 1px rgba(59,69,160,0.22)' }
    : { color: 'rgba(148,163,184,0.75)' };

  const hoverOn = (e: React.MouseEvent<HTMLElement>) => {
    if (!isActive) {
      (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.9)';
      (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.05)';
    }
  };
  const hoverOff = (e: React.MouseEvent<HTMLElement>) => {
    if (!isActive) {
      (e.currentTarget as HTMLElement).style.color = baseStyle.color as string;
      (e.currentTarget as HTMLElement).style.background = 'transparent';
    }
  };

  const innerContent = (
    <>
      {isActive && !hasChildren && (
        <span
          className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full"
          style={{ background: 'linear-gradient(180deg, #5C62B0 0%, #3B45A0 100%)' }}
        />
      )}
      <div className="w-5 h-5 flex items-center justify-center shrink-0" style={{ opacity: isActive ? 1 : 0.5 }}>
        {moduleIcon(mod.code)}
      </div>
      {isExpanded && (
        <>
          <span className="flex-1 text-left whitespace-nowrap truncate">{mod.display_name}</span>
          {hasChildren && (
            <svg
              className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
              fill="none" stroke="currentColor" viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          )}
        </>
      )}
    </>
  );

  const itemClass = `w-full flex items-center gap-2.5 px-3 py-2.5 text-[13px] font-medium transition-all duration-150 rounded-[8px] ${!isExpanded ? 'justify-center' : ''}`;

  return (
    <li className="relative mx-2">
      {hasChildren ? (
        <button
          onClick={() => isExpanded && onToggle()}
          title={!isExpanded ? mod.display_name : undefined}
          className={itemClass}
          style={baseStyle}
          onMouseEnter={hoverOn}
          onMouseLeave={hoverOff}
        >
          {innerContent}
        </button>
      ) : (
        <Link
          href={href}
          title={!isExpanded ? mod.display_name : undefined}
          className={itemClass}
          style={baseStyle}
          onMouseEnter={hoverOn}
          onMouseLeave={hoverOff}
        >
          {innerContent}
        </Link>
      )}

      {isExpanded && isOpen && hasChildren && (
        <ul className="mt-0.5 space-y-px">
          {mod.children.map((child) => (
            <SubItem key={child.code} child={child} pathname={pathname} />
          ))}
        </ul>
      )}
    </li>
  );
}

// ── SubItem ───────────────────────────────────────────────────────────────────

function SubItem({ child, pathname }: { child: Module; pathname: string }) {
  const href = moduleHref(child.code);
  const isActive = pathname === href || pathname.startsWith(href + '/');

  return (
    <li className="relative ml-5 mr-0">
      <Link
        href={href}
        className="w-full flex items-center gap-2 px-3 py-2 text-[12px] font-medium transition-all duration-150 rounded-[8px]"
        style={
          isActive
            ? { color: '#fff', background: 'rgba(59,69,160,0.18)', boxShadow: 'inset 0 0 0 1px rgba(59,69,160,0.24)' }
            : { color: 'rgba(148,163,184,0.65)' }
        }
        onMouseEnter={(e) => {
          if (!isActive) {
            (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.85)';
            (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.05)';
          }
        }}
        onMouseLeave={(e) => {
          if (!isActive) {
            (e.currentTarget as HTMLElement).style.color = 'rgba(148,163,184,0.65)';
            (e.currentTarget as HTMLElement).style.background = 'transparent';
          }
        }}
      >
        {isActive && (
          <span
            className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-r-full"
            style={{ background: 'linear-gradient(180deg, #5C62B0 0%, #3B45A0 100%)' }}
          />
        )}
        {moduleIcon(child.code, true)}
        <span className="flex-1 truncate">{child.display_name}</span>
      </Link>
    </li>
  );
}

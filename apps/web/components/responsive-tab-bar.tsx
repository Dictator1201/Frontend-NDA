'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronDown, MoreHorizontal } from 'lucide-react';

export interface TabItem {
  id: string;
  label: string;
  icon?: React.FC<{ className?: string }>;
  badge?: number;
}

export type TabTheme = 'indigo' | 'stride';

interface Props {
  readonly tabs: readonly TabItem[];
  readonly activeId: string;
  readonly onSelect: (id: string) => void;
  readonly inlineCountNarrow?: number;
  readonly theme?: TabTheme;
}

const NARROW_BREAKPOINT = 1280;

export function ResponsiveTabBar({ tabs, activeId, onSelect, inlineCountNarrow = 5, theme = 'indigo' }: Props) {
  const [isNarrow, setIsNarrow] = useState(
    typeof window !== 'undefined' ? window.innerWidth < NARROW_BREAKPOINT : false,
  );

  useEffect(() => {
    const onResize = () => setIsNarrow(window.innerWidth < NARROW_BREAKPOINT);
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // stride is always a plain scrollable strip — no breakpoint, no dropdown
  if (theme === 'stride') {
    return <WideTabBar tabs={tabs} activeId={activeId} onSelect={onSelect} theme={theme} />;
  }

  if (isNarrow) {
    return <NarrowTabBar tabs={tabs} activeId={activeId} onSelect={onSelect} inlineCount={inlineCountNarrow} theme={theme} />;
  }
  return <WideTabBar tabs={tabs} activeId={activeId} onSelect={onSelect} theme={theme} />;
}

function WideTabBar({ tabs, activeId, onSelect, theme }: { tabs: readonly TabItem[]; activeId: string; onSelect: (id: string) => void; theme: TabTheme }) {
  const ref = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const recalc = () => {
    const el = ref.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    recalc();
    el.addEventListener('scroll', recalc, { passive: true });
    window.addEventListener('resize', recalc);
    return () => {
      el.removeEventListener('scroll', recalc);
      window.removeEventListener('resize', recalc);
    };
  }, []);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const active = el.querySelector<HTMLElement>(`[data-tab-id="${activeId}"]`);
    if (!active) return;
    const target = active.offsetLeft - (el.clientWidth - active.offsetWidth) / 2;
    el.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
  }, [activeId]);

  const scrollBy = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(240, el.clientWidth * 0.5), behavior: 'smooth' });
  };

  const isStride = theme === 'stride';

  return (
    <div className="relative">
      <div
        ref={ref}
        role="tablist"
        className={isStride
          ? 'flex items-center w-full gap-0.5 overflow-x-auto scrollbar-hide'
          : 'flex gap-0.5 overflow-x-auto scrollbar-hide'}
      >
        {tabs.map((t) => (
          <TabButton key={t.id} tab={t} active={t.id === activeId} onClick={() => onSelect(t.id)} theme={theme} />
        ))}
      </div>

      {canLeft && (
        <>
          <div className={`pointer-events-none absolute left-0 top-0 bottom-0 w-10 bg-gradient-to-r to-transparent ${isStride ? 'from-[#141636] via-[#141636]/80' : 'from-white via-white/80 rounded-l-xl'}`} />
          <button
            onClick={() => scrollBy(-1)}
            aria-label="Scroll tabs left"
            className={`absolute left-0 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center transition-colors z-10 ${isStride ? 'bg-white/15 text-white/80 hover:text-white' : 'bg-white border border-[#E9E6DD] text-[#766F5D] hover:text-[#14234B] shadow-sm'}`}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        </>
      )}
      {canRight && (
        <>
          <div className={`pointer-events-none absolute right-0 top-0 bottom-0 w-10 bg-gradient-to-l to-transparent ${isStride ? 'from-[#141636] via-[#141636]/80' : 'from-white via-white/80 rounded-r-xl'}`} />
          <button
            onClick={() => scrollBy(1)}
            aria-label="Scroll tabs right"
            className={`absolute right-0 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center transition-colors z-10 ${isStride ? 'bg-white/15 text-white/80 hover:text-white' : 'bg-white border border-[#E9E6DD] text-[#766F5D] hover:text-[#14234B] shadow-sm'}`}
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </>
      )}
    </div>
  );
}

function NarrowTabBar({
  tabs, activeId, onSelect, inlineCount, theme,
}: { tabs: readonly TabItem[]; activeId: string; onSelect: (id: string) => void; inlineCount: number; theme: TabTheme }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  let inline = tabs.slice(0, inlineCount);
  let overflow = tabs.slice(inlineCount);
  if (overflow.some((t) => t.id === activeId)) {
    const activeTab = tabs.find((t) => t.id === activeId)!;
    inline = [...inline.slice(0, -1), activeTab];
    overflow = tabs.filter((t) => !inline.some((i) => i.id === t.id));
  }

  const isStride = theme === 'stride';

  return (
    <div
      ref={wrapRef}
      className={isStride
        ? 'flex items-center gap-0.5 relative'
        : 'flex gap-0.5 relative'}
    >
      {inline.map((t) => (
        <TabButton key={t.id} tab={t} active={t.id === activeId} onClick={() => onSelect(t.id)} theme={theme} />
      ))}
      {overflow.length > 0 && (
        <>
          <button
            onClick={() => setOpen((v) => !v)}
            className={isStride
              ? `relative flex items-center gap-2 px-[13px] py-[9px] text-sm font-semibold rounded-[10px] leading-none transition-colors ${open ? 'bg-white/[0.12] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.10)]' : 'text-[rgba(231,233,245,0.62)] hover:text-[#eef0fb] hover:bg-white/[0.07]'}`
              : `relative flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium rounded-t-lg border-b-2 transition-colors ${open ? 'text-canvas-900 bg-canvas-100 border-canvas-300' : 'text-canvas-500 hover:text-canvas-700 hover:bg-canvas-50 border-transparent'}`}
            aria-expanded={open}
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
            More
            <ChevronDown className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>

          {open && (
            <div className="absolute right-0 top-full mt-1 z-30 w-56 bg-white border border-[#E9E6DD] rounded-lg shadow-lg overflow-hidden">
              {overflow.map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() => { onSelect(t.id); setOpen(false); }}
                    className={`w-full flex items-center gap-2 px-3 py-2 text-sm text-left hover:bg-[#F5F3EE] ${
                      t.id === activeId
                        ? (isStride ? 'bg-[#F3F1E8] text-[#14234B] font-semibold' : 'bg-indigo-50 text-indigo-700 font-medium')
                        : 'text-[#766F5D]'
                    }`}
                  >
                    {Icon && <Icon className="w-3.5 h-3.5" />}
                    <span className="flex-1 truncate">{t.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function TabButton({ tab, active, onClick, theme = 'indigo' }: { tab: TabItem; active: boolean; onClick: () => void; theme?: TabTheme }) {
  const Icon = tab.icon;

  if (theme === 'stride') {
    return (
      <button
        role="tab"
        data-tab-id={tab.id}
        aria-selected={active}
        onClick={onClick}
        className={`relative flex-1 min-w-max flex items-center justify-center gap-2 px-[13px] py-[9px] text-sm font-semibold rounded-[10px] whitespace-nowrap leading-none transition-colors duration-150 ${
          active
            ? 'bg-white/[0.12] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.10)]'
            : 'text-[rgba(231,233,245,0.62)] hover:text-[#eef0fb] hover:bg-white/[0.07]'
        }`}
      >
        {Icon && <Icon className="w-4 h-4 shrink-0" />}
        {tab.label}
        {tab.badge !== undefined && tab.badge > 0 && (
          <span className={`ml-0.5 text-[11px] font-semibold rounded-[10px] min-w-[19px] h-[19px] px-1.5 flex items-center justify-center ${active ? 'bg-white text-[#1b1e3c]' : 'bg-white/[0.16] text-white'}`}>
            {tab.badge}
          </span>
        )}
      </button>
    );
  }

  return (
    <button
      role="tab"
      data-tab-id={tab.id}
      aria-selected={active}
      onClick={onClick}
      className={`relative flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium transition-colors rounded-t-lg whitespace-nowrap shrink-0 ${
        active
          ? 'text-indigo-600 bg-indigo-50/80 border-b-2 border-indigo-500'
          : 'text-[#766F5D] hover:text-[#14234B] hover:bg-[#F5F3EE] border-b-2 border-transparent'
      }`}
    >
      {Icon && <Icon className="w-3.5 h-3.5" />}
      {tab.label}
    </button>
  );
}

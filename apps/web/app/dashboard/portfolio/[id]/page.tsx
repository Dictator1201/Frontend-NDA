'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import {
  UsersRound, LayoutDashboard, ShieldCheck, ScanSearch,
  FileText, FileSignature, FileSpreadsheet, FileCheck2, Folder, Scale,
  ChevronLeft, ChevronRight,
} from 'lucide-react';
import { ResponsiveTabBar } from '@/components/responsive-tab-bar';
import type { TabItem } from '@/components/responsive-tab-bar';
import { UnderlineTabBar } from '@/components/underline-tab-bar';
import { IrlTab } from '@/app/irl/IrlTab';
import { InternalWorkingPanel } from '@/app/irl/InternalWorkingPanel';

const FluxField = dynamic(() => import('@/components/flux-field'), { ssr: false });

type Company = {
  id: string;
  name: string;
  stage: string | null;
  sector: string | null;
  geography: string | null;
  website: string | null;
  description: string;
  founded_year: number | null;
};

type Facility = {
  id: string;
  region: string | null;
  stage: string | null;
  status: string | null;
};

const TABS: TabItem[] = [
  { id: 'company',         label: 'Company',           icon: UsersRound },
  { id: 'overview',        label: 'Live Deal',         icon: LayoutDashboard },
  { id: 'compliance',      label: 'Approval Workflow', icon: ShieldCheck },
  { id: 'repository',      label: 'IRL',               icon: ScanSearch },
  { id: 'note',            label: 'Note',              icon: FileText },
  { id: 'ts',              label: 'Term Sheet',        icon: FileSignature },
  { id: 'cam',             label: 'CAM',               icon: FileSpreadsheet },
  { id: 'sanction-letter', label: 'Sanction Letter',   icon: FileCheck2 },
  { id: 'txn-docs',        label: 'Transaction Docs',  icon: Folder },
  { id: 'external-review', label: 'Legal & Trustee',   icon: Scale },
];

export default function CompanyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [company, setCompany] = useState<Company | null>(null);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [activeFacilityId, setActiveFacilityId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('company');
  const [irlSubTab, setIrlSubTab] = useState<'note' | 'cam' | 'stride'>('note');

  useEffect(() => {
    async function load() {
      try {
        const [companyRes, facilitiesRes] = await Promise.all([
          fetch(`/api/portfolio/${id}`),
          fetch(`/api/portfolio/${id}/facilities`),
        ]);
        if (companyRes.ok) {
          const json = await companyRes.json();
          setCompany(json.response ?? null);
        }
        if (facilitiesRes.ok) {
          const json = await facilitiesRes.json();
          const list: Facility[] = json.response ?? [];
          setFacilities(list);
          if (list.length > 0) setActiveFacilityId(list[0].id);
        }
      } catch { /* handled by null state */ }
    }
    load();
  }, [id]);

  const irlSubTabRef = useRef<HTMLDivElement>(null);
  const [irlCanLeft, setIrlCanLeft] = useState(false);
  const [irlCanRight, setIrlCanRight] = useState(false);

  useEffect(() => {
    const el = irlSubTabRef.current;
    if (!el) return;
    const recalc = () => {
      setIrlCanLeft(el.scrollLeft > 4);
      setIrlCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    };
    recalc();
    el.addEventListener('scroll', recalc, { passive: true });
    window.addEventListener('resize', recalc);
    return () => { el.removeEventListener('scroll', recalc); window.removeEventListener('resize', recalc); };
  }, []);

  const facilityPill = facilities.length > 0 ? (
    <div role="tablist" className="inline-flex gap-0.5 rounded-[7px] p-0.5 bg-[#ECEEF4] border border-[#E2E4EC]">
      {facilities.map((f, i) => {
        const active = f.id === activeFacilityId;
        return (
          <button
            key={f.id}
            role="tab"
            aria-selected={active}
            onClick={() => setActiveFacilityId(f.id)}
            className={`px-2 py-0.5 rounded-[5px] text-[10px] font-semibold font-mono transition-all whitespace-nowrap ${
              active ? 'bg-indigo-800 text-white' : 'bg-transparent text-[#6B7088]'
            }`}
          >
            Facility {i + 1}
          </button>
        );
      })}
    </div>
  ) : null;

  return (
    <div className="flex flex-col h-full min-h-0 -m-6">

      {/* ── Clean nav header — tab bar only, no identity chrome ── */}
      <div className="stride-header sticky top-0 z-10">
        <div className="px-6 flex items-center h-[60px]">
          <div className="flex-1 min-w-0">
            <ResponsiveTabBar
              tabs={TABS}
              activeId={activeTab}
              onSelect={setActiveTab}
              theme="stride"
            />
          </div>
        </div>
      </div>

      {/* ── Tab content ───────────────────────────────────────────────── */}
      <div className="flex-1 min-h-0 relative overflow-hidden bg-surface isolate">

        {activeTab === 'repository' && activeFacilityId ? (
          <div className="h-full flex flex-col">
            {/* Sub-tab bar — glass-chrome surface with facility pill inline on the right */}
            <div className="glass-chrome px-4 flex items-center gap-3">
              <div className="flex-1 min-w-0 relative">
                <div ref={irlSubTabRef} className="overflow-x-auto scrollbar-hide flex items-center">
                  <UnderlineTabBar
                    tabs={[
                      { id: 'note',   label: 'Note IRL' },
                      { id: 'cam',    label: 'CAM IRL' },
                      { id: 'stride', label: 'Internal Working' },
                    ]}
                    activeId={irlSubTab}
                    onSelect={(id) => setIrlSubTab(id as 'note' | 'cam' | 'stride')}
                  />
                </div>
                {irlCanLeft && (
                  <>
                    <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-white/80 to-transparent" />
                    <button
                      onClick={() => irlSubTabRef.current?.scrollBy({ left: -150, behavior: 'smooth' })}
                      aria-label="Scroll left"
                      className="absolute left-0 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center bg-white border border-[#E2E4EC] text-[#6B7280] hover:text-[#374151] shadow-sm z-10"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
                {irlCanRight && (
                  <>
                    <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-white/80 to-transparent" />
                    <button
                      onClick={() => irlSubTabRef.current?.scrollBy({ left: 150, behavior: 'smooth' })}
                      aria-label="Scroll right"
                      className="absolute right-0 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center bg-white border border-[#E2E4EC] text-[#6B7280] hover:text-[#374151] shadow-sm z-10"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
              {facilityPill && <div className="shrink-0">{facilityPill}</div>}
            </div>

            {/* Always keep Note IRL and CAM IRL mounted so state is preserved on sub-tab switch */}
            <div className={`flex-1 flex flex-col min-h-0${irlSubTab === 'note' ? '' : ' hidden'}`}>
              <IrlTab facilityId={activeFacilityId} companyId={id} lakeNameFilter="Note IRL" />
            </div>
            <div className={`flex-1 flex flex-col min-h-0${irlSubTab === 'cam' ? '' : ' hidden'}`}>
              <IrlTab facilityId={activeFacilityId} companyId={id} lakeNameFilter="CAM IRL" />
            </div>
            {irlSubTab === 'stride' && (
              <div className="flex-1 min-h-0 overflow-y-auto">
                <InternalWorkingPanel facilityId={activeFacilityId} />
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Facility pill — floats top-right on placeholder tabs */}
            {facilityPill && (
              <div className="absolute top-2 right-4 z-20">{facilityPill}</div>
            )}
            {/* Light aurora wash behind placeholder content */}
            <div className="absolute inset-0 -z-10 pointer-events-none" aria-hidden="true">
              <FluxField light />
            </div>
            <div className="flex items-center justify-center h-full">
              <div className="flex flex-col items-center gap-3 text-center">
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center"
                  style={{ background: 'rgba(41,47,128,0.06)' }}
                >
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"
                    style={{ color: '#ADAFD8' }}>
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                      d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                  </svg>
                </div>
                <p className="text-sm font-semibold" style={{ color: '#14234B' }}>Development in Progress</p>
                <p className="text-xs" style={{ color: '#8088D0' }}>
                  {TABS.find(t => t.id === activeTab)?.label} · coming soon
                </p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}


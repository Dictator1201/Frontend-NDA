'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  HiOutlinePlus, HiOutlineMagnifyingGlass, HiOutlineXMark, HiOutlineListBullet,
  HiOutlineSquares2X2, HiOutlineChevronDown, HiOutlineArrowUturnLeft,
  HiOutlineEllipsisVertical, HiOutlineDocumentText, HiPaperAirplane,
  HiOutlineCheckCircle, HiOutlineClock, HiOutlineArrowTopRightOnSquare,
} from 'react-icons/hi2';
import { type Enums } from './types';
import { NdaDrawer } from './NdaDrawer';


type Nda = {
  id: number;
  status: string;
  title: string | null;
  company_name: string | null;
  nda_type: string | null;
  jurisdiction: string | null;
  fund_manager_entity: string | null;
  zoho_request_id: string | null;
  date_till_signed: string | null;
  last_status_at: string | null;
  created_at: string | null;
};

const CHIP_STATUSES = ['in_progress', 'completed', 'declined', 'expired', 'recalled'] as const;
const BOARD_STATUSES = ['in_progress', 'completed', 'declined', 'expired', 'recalled'] as const;

const STATUS_META: Record<string, { label: string; fg: string; bg: string }> = {
in_progress: { label: 'In Progress', fg: '#3B45A0', bg: '#EDEDF7' },
  completed:   { label: 'Completed',   fg: '#157F52', bg: '#E7F5EE' },
  declined:    { label: 'Declined',    fg: '#C0392B', bg: '#FBECEA' },
  expired:     { label: 'Expired',     fg: '#B0892A', bg: '#FBF7EC' },
  recalled:    { label: 'Recalled',    fg: '#9A5BC0', bg: '#F4ECFB' },
};

const NDA_TYPE_LABEL: Record<string, string> = {
  oneway: 'One-way', mutual: 'Mutual', coinvesting: 'Co-investing', counterparty: 'Counterparty',
};

type Tpl = {
  id: number; name: string; fund_manager_entity: string | null;
  category: string | null; is_syndication: boolean; s3_key: string; created_at: string;
};
const CATEGORY_LABEL: Record<string, string> = {
  disclosing: 'Disclosing Party', mutual: 'Mutual', receiving: 'Receiving Party', triparty: 'Tripartite',
};
const CATEGORY_META: Record<string, { fg: string; bg: string }> = {
  disclosing: { fg: '#3B45A0', bg: '#EDEDF7' },
  mutual:     { fg: '#157F52', bg: '#E7F5EE' },
  receiving:  { fg: '#B0892A', bg: '#FBF7EC' },
  triparty:   { fg: '#9A5BC0', bg: '#F4ECFB' },
};

const STATS: { key: string; label: string; color: string }[] = [
  { key: 'in_progress', label: 'In Progress', color: '#3B45A0' },
  { key: 'completed',   label: 'Completed',   color: '#157F52' },
  { key: 'declined',    label: 'Declined',    color: '#C0392B' },
  { key: 'expired',     label: 'Expired',     color: '#B0892A' },
  { key: 'recalled',    label: 'Recalled',    color: '#9A5BC0' },
];

function fmtDate(s: string | null): string {
  if (!s) return '—';
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
function synthRef(n: Nda): string {
  const yr = n.created_at ? new Date(n.created_at).getFullYear() : new Date().getFullYear();
  return `NDA-${yr}-${String(n.id).padStart(4, '0')}`;
}

function StatusPill({ status }: { status: string }) {
  const m = STATUS_META[status] ?? { label: status, fg: '#766F5D', bg: '#F1EFE9' };
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold" style={{ color: m.fg, background: m.bg }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: m.fg }} />{m.label}
    </span>
  );
}

function RecallConfirmModal({ nda, busy, onConfirm, onClose }: {
  nda: Nda; busy: boolean; onConfirm: (n: Nda) => void; onClose: () => void;
}) {
  const [entered, setEntered] = useState(false);
  useEffect(() => { const r = requestAnimationFrame(() => setEntered(true)); return () => cancelAnimationFrame(r); }, []);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const companyLabel = nda.company_name ?? nda.title ?? `NDA #${nda.id}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6"
      style={{ background: 'rgba(20,35,75,0.5)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full max-w-[420px] bg-white rounded-2xl overflow-hidden transition-all duration-240 ease-out"
        style={{
          boxShadow: '0 24px 64px rgba(0,0,0,0.20)',
          opacity: entered ? 1 : 0,
          transform: entered ? 'scale(1) translateY(0)' : 'scale(0.96) translateY(10px)',
        }}>
        {/* Top bar */}
        <div className="h-1 w-full" style={{ background: '#C0392B' }} />

        <div className="px-6 pt-6 pb-7">
          {/* Icon */}
          <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4" style={{ background: '#FBECEA' }}>
            <HiOutlineArrowUturnLeft className="w-5 h-5" style={{ color: '#C0392B' }} />
          </div>

          <p className="text-[17px] font-bold mb-1" style={{ color: '#14234B' }}>Recall NDA</p>
          <p className="text-[13px] leading-relaxed mb-5" style={{ color: '#6B6F86' }}>
            Are you sure you want to recall the NDA for{' '}
            <span className="font-semibold" style={{ color: '#14234B' }}>{companyLabel}</span>?
            This will immediately revoke access in Zoho Sign and set the status to Recalled.
          </p>

          {/* Company chip */}
          <div className="flex items-center gap-2 px-4 py-3 rounded-xl mb-6" style={{ background: '#F8F7FE', border: '1px solid #EEEDF6' }}>
            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: '#C0392B' }} />
            <span className="text-[13px] font-semibold truncate" style={{ color: '#14234B' }}>{companyLabel}</span>
            <StatusPill status={nda.status} />
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            <button onClick={onClose} disabled={busy}
              className="flex-1 py-2.5 rounded-xl text-[13px] font-semibold border transition-colors disabled:opacity-40"
              style={{ borderColor: '#E3E2F0', color: '#4A4E66' }}>
              Cancel
            </button>
            <button onClick={() => onConfirm(nda)} disabled={busy}
              className="flex-1 py-2.5 rounded-xl text-[13px] font-semibold text-white transition-opacity disabled:opacity-50"
              style={{ background: '#C0392B' }}>
              {busy ? 'Recalling…' : 'Yes, recall NDA'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CompanyHistoryModal({ companyName, localRows, onClose }: {
  companyName: string; localRows: Nda[]; onClose: () => void;
}) {
  const [entered, setEntered] = useState(false);
  const [ndas, setNdas] = useState<Nda[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [docUrls, setDocUrls] = useState<Record<number, string>>({});

  useEffect(() => { const r = requestAnimationFrame(() => setEntered(true)); return () => cancelAnimationFrame(r); }, []);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') { setEntered(false); setTimeout(onClose, 240); } };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/nda/ndas?search=${encodeURIComponent(companyName)}&pageSize=50`)
      .then(r => r.json())
      .then(j => {
        const fetched: Nda[] = j.response?.data ?? [];
        // Overlay optimistic local state so recalled/updated NDAs show the correct status
        const localMap = new Map(localRows.map(r => [r.id, r]));
        setNdas(fetched.map(n => localMap.has(n.id) ? { ...n, status: localMap.get(n.id)!.status } : n));
      })
      .catch(() => setNdas([]))
      .finally(() => setLoading(false));
  }, [companyName, localRows]);

  async function openDoc(docId: number) {
    if (docUrls[docId]) { window.open(docUrls[docId], '_blank'); return; }
    try {
      const j = await (await fetch(`/api/nda/documents/${docId}/signed-url`)).json();
      const url = j.response?.url;
      if (url) { setDocUrls(prev => ({ ...prev, [docId]: url })); window.open(url, '_blank'); }
    } catch { /* noop */ }
  }

  const dismiss = () => { setEntered(false); setTimeout(onClose, 240); };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-6"
      style={{ background: 'rgba(20,35,75,0.45)' }}
      onClick={e => { if (e.target === e.currentTarget) dismiss(); }}>
      <div className="w-full max-w-[640px] max-h-[78vh] bg-white rounded-2xl flex flex-col overflow-hidden transition-all duration-240 ease-out"
        style={{
          boxShadow: '0 24px 64px rgba(0,0,0,0.18)',
          opacity: entered ? 1 : 0,
          transform: entered ? 'scale(1) translateY(0)' : 'scale(0.97) translateY(12px)',
        }}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 shrink-0" style={{ borderBottom: '1px solid #EEEDF6' }}>
          <div>
            <p className="text-[16px] font-bold" style={{ color: '#14234B' }}>{companyName}</p>
            <p className="text-[12px] mt-0.5" style={{ color: '#9A9DB5' }}>All documents shared with this company</p>
          </div>
          <button onClick={dismiss} className="w-8 h-8 rounded-md flex items-center justify-center hover:bg-[#F6F5FC]" style={{ color: '#6B6F86' }}>
            <HiOutlineXMark className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
          {loading ? (
            <p className="text-[13px] text-center py-10" style={{ color: '#9A9DB5' }}>Loading…</p>
          ) : ndas.length === 0 ? (
            <p className="text-[13px] text-center py-10" style={{ color: '#9A9DB5' }}>No documents found.</p>
          ) : ndas.map(n => (
            <div key={n.id} className="rounded-xl border overflow-hidden" style={{ borderColor: '#EEEDF6' }}>
              {/* NDA row */}
              <button onClick={() => setExpandedId(expandedId === n.id ? null : n.id)}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[#FAFAFE] transition-colors">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold truncate" style={{ color: '#14234B' }}>
                    {synthRef(n)} · {n.nda_type ? (NDA_TYPE_LABEL[n.nda_type] ?? n.nda_type) : 'NDA'}
                  </p>
                  <p className="text-[12px] mt-0.5" style={{ color: '#9A9DB5' }}>
                    {fmtDate(n.created_at)}{n.jurisdiction ? ` · ${n.jurisdiction}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusPill status={n.status} />
                  <HiOutlineChevronDown className="w-4 h-4 transition-transform" style={{ color: '#9A9DB5', transform: expandedId === n.id ? 'rotate(180deg)' : 'rotate(0deg)' }} />
                </div>
              </button>

              {/* Documents sub-list */}
              {expandedId === n.id && (
                <NdaDocuments ndaId={n.id} onOpen={openDoc} />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function NdaDocuments({ ndaId, onOpen }: { ndaId: number; onOpen: (docId: number) => void }) {
  const [docs, setDocs] = useState<{ id: number; kind: string; created_at: string }[] | null>(null);

  useEffect(() => {
    fetch(`/api/nda/ndas/${ndaId}`)
      .then(r => r.json())
      .then(j => setDocs(j.response?.documents ?? []))
      .catch(() => setDocs([]));
  }, [ndaId]);

  if (docs === null) return <p className="px-4 pb-3 text-[12px]" style={{ color: '#9A9DB5' }}>Loading…</p>;
  if (docs.length === 0) return <p className="px-4 pb-3 text-[12px]" style={{ color: '#B0AEC8' }}>No documents attached.</p>;

  return (
    <div className="px-4 pb-3 space-y-2" style={{ borderTop: '1px solid #F4F3FA', background: '#FAFAFE' }}>
      {docs.map(doc => (
        <button key={doc.id} onClick={() => onOpen(doc.id)}
          className="w-full flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left hover:bg-white transition-colors mt-2"
          style={{ border: '1px solid #EEEDF6' }}>
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: '#EEF2FF' }}>
              <HiOutlineDocumentText className="w-3.5 h-3.5" style={{ color: '#4F46E5' }} />
            </div>
            <div>
              <p className="text-[12px] font-semibold capitalize" style={{ color: '#14234B' }}>{doc.kind.replace(/_/g, ' ')}</p>
              <p className="text-[11px]" style={{ color: '#9A9DB5' }}>{fmtDate(doc.created_at)}</p>
            </div>
          </div>
          <HiOutlineArrowTopRightOnSquare className="w-4 h-4 shrink-0" style={{ color: '#9A9DB5' }} />
        </button>
      ))}
    </div>
  );
}

export default function NdaPage() {
  const router = useRouter();
  const [tab, setTab] = useState<'ndas' | 'general' | 'templates'>('ndas');
  const [view, setView] = useState<'list' | 'board'>('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [jurisdiction, setJurisdiction] = useState('');
  const [rows, setRows] = useState<Nda[]>([]);
  const [generalRows, setGeneralRows] = useState<Nda[]>([]);
  const [columns, setColumns] = useState<Record<string, Nda[]>>({});
  const [summary, setSummary] = useState<Record<string, number>>({});
  const [enums, setEnums] = useState<Enums | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [extendTarget, setExtendTarget] = useState<Nda | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [historyCompany, setHistoryCompany] = useState<{ name: string } | null>(null);
  const [recallTarget, setRecallTarget] = useState<Nda | null>(null);
  const [templates, setTemplates] = useState<Tpl[]>([]);
  const [templateBucket, setTemplateBucket] = useState<'fund_manager_entity' | 'category'>('fund_manager_entity');

  const total = BOARD_STATUSES.reduce((s, k) => s + (summary[k] ?? 0), 0);

  useEffect(() => {
    fetch('/api/nda/templates').then((r) => r.json()).then((j) => setTemplates(j.response ?? [])).catch(() => {});
  }, []);

  const loadSummary = useCallback(async () => {
    try { setSummary((await (await fetch('/api/nda/kanban/summary')).json()).response ?? {}); } catch { /* noop */ }
  }, []);

  const loadGeneral = useCallback(async () => {
    try { setGeneralRows((await (await fetch('/api/nda/general-documents')).json()).response ?? []); } catch { /* noop */ }
  }, []);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: '1', pageSize: '50' });
      if (search) qs.set('search', search);
      if (statusFilter) qs.set('status', statusFilter);
      setRows((await (await fetch(`/api/nda/ndas?${qs}`)).json()).response?.data ?? []);
    } catch { setRows([]); } finally { setLoading(false); }
  }, [search, statusFilter]);

  const loadBoard = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: '1', pageSize: '50' });
      if (search) qs.set('search', search);
      const resp = (await (await fetch(`/api/nda/kanban/all?${qs}`)).json()).response ?? {};
      const cols: Record<string, Nda[]> = {};
      for (const s of BOARD_STATUSES) cols[s] = resp[s]?.data ?? [];
      setColumns(cols);
    } catch { setColumns({}); } finally { setLoading(false); }
  }, [search]);

  useEffect(() => {
    fetch('/api/nda/enums').then((r) => r.json()).then((j) => setEnums(j.response ?? null)).catch(() => {});
    loadSummary(); loadGeneral();
  }, [loadSummary, loadGeneral]);

  useEffect(() => {
    if (tab !== 'ndas') { setLoading(false); return; }
    const t = setTimeout(() => { view === 'list' ? loadList() : loadBoard(); }, 350);
    return () => clearTimeout(t);
  }, [tab, view, loadList, loadBoard]);

  const refresh = () => { loadSummary(); loadGeneral(); if (tab === 'ndas') view === 'list' ? loadList() : loadBoard(); };

  async function act(id: number, path: string, method: string) {
    setBusyId(id);
    try { if (!(await fetch(`/api/nda/ndas/${id}${path}`, { method })).ok) throw new Error(); refresh(); }
    catch { /* noop */ } finally { setBusyId(null); }
  }
  const recall = (n: Nda) => setRecallTarget(n);
  async function confirmRecall(n: Nda) {
    setRecallTarget(null);
    const prevStatus = n.status;
    setRows(prev => prev.map(r => r.id === n.id ? { ...r, status: 'recalled' } : r));
    setColumns(prev => {
      const next = { ...prev };
      for (const col of Object.keys(next)) {
        next[col] = next[col].filter(r => r.id !== n.id);
      }
      next.recalled = [{ ...n, status: 'recalled' }, ...(next.recalled ?? [])];
      return next;
    });
    setSummary(prev => ({
      ...prev,
      [prevStatus]: Math.max(0, (prev[prevStatus] ?? 0) - 1),
      recalled: (prev.recalled ?? 0) + 1,
    }));
    await act(n.id, '/recall', 'POST');
  }
  const del    = (n: Nda) => { if (confirm('Delete this NDA?')) act(n.id, '', 'DELETE'); };
  async function doExtend(n: Nda, date: string) {
    setBusyId(n.id);
    try { if (!(await fetch(`/api/nda/ndas/${n.id}/extend?expire_by=${date}`, { method: 'PUT' })).ok) throw new Error(); setExtendTarget(null); refresh(); }
    catch { /* noop */ } finally { setBusyId(null); }
  }

  // Client-side jurisdiction filter (List + General).
  const jFilter = (n: Nda) => !jurisdiction || (n.jurisdiction ?? '') === jurisdiction;
  const sFilter = (n: Nda) => !statusFilter || n.status === statusFilter;
  const txtFilter = (n: Nda) => !search || (n.company_name ?? n.title ?? '').toLowerCase().includes(search.toLowerCase());

  const visibleRows = tab === 'ndas'
    ? rows.filter(jFilter)
    : generalRows.filter(jFilter).filter(sFilter).filter(txtFilter);

  return (
    <div className="min-h-full" style={{ background: '#F4F4FB' }}>
      <div className="px-8 py-7 max-w-[1500px] mx-auto">
        {/* Eyebrow */}
        <div className="flex items-center gap-3 mb-3">
          <span className="text-[11px] font-bold uppercase tracking-[0.22em] font-mono" style={{ color: '#8488C4' }}>NDA Management</span>
          <span className="flex-1 h-px" style={{ background: 'linear-gradient(90deg,#D5D6EF,transparent)' }} />
        </div>

        {/* Headline + top-right cluster */}
        <div className="flex items-start justify-between gap-6 mb-7">
          <div className="max-w-[640px]">
            <h1 className="text-[32px] sm:text-[44px] leading-[1.05] font-bold tracking-[-0.02em]" style={{ color: '#14234B' }}>
              {total} agreements, one source of truth.
            </h1>
            <p className="text-[14px] mt-3" style={{ color: '#6B6F86' }}>
              Send, track and renew every NDA and execution document across the fund — with full signatory, jurisdiction and lifecycle visibility.
            </p>
          </div>
          <div className="flex flex-col items-end gap-3 shrink-0">
            <div className="flex items-center gap-2.5">
              <AddTemplateBtn />
              <SendNdaBtn />
            </div>
          </div>
        </div>

        {/* Stat strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-8">
          {STATS.map((s) => (
            <div key={s.key} className="px-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: '#9A9DB5' }}>{s.label}</p>
              <p className="text-[30px] font-bold leading-tight mt-1 font-mono" style={{ color: s.color }}>
                {summary[s.key] ?? 0}
              </p>
            </div>
          ))}
        </div>

        {/* Tabs + view toggle */}
        <div className="flex items-center justify-between mb-5">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-[#E3E2F0]">
            <TabBtn label={`NDAs (${total})`} active={tab === 'ndas'} onClick={() => setTab('ndas')} />
            <TabBtn label={`General Documents (${generalRows.length})`} active={tab === 'general'} onClick={() => { setTab('general'); setView('list'); }} />
          </div>
          {tab === 'ndas' && (
          <div className="flex items-center rounded-full p-0.5 bg-white border border-[#E3E2F0]">
            {([['list', 'List', HiOutlineListBullet], ['board', 'Board', HiOutlineSquares2X2]] as const).map(([v, label, Icon]) => (
              <button key={v} onClick={() => setView(v)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 text-[12px] font-semibold rounded-full"
                style={view === v ? { background: '#14234B', color: '#fff' } : { color: '#6B6F86' }}>
                <Icon className="w-4 h-4" /> {label}
              </button>
            ))}
          </div>
          )}
        </div>

        {/* Search + filters */}
        <div className="flex items-center gap-2 flex-wrap mb-4">
          <div className="relative w-[260px]">
            <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9A9DB5]" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tab === 'templates' ? 'Search templates…' : 'Search company or ref…'}
              className="w-full pl-9 pr-3 py-2 text-[13px] rounded-full bg-white border border-[#E3E2F0] focus:border-[#4F46E5] focus:outline-none" />
          </div>
          {tab !== 'templates' && (
            <>
              <StatusDropdown value={statusFilter} onChange={setStatusFilter} summary={summary} total={total} />
              <select value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)}
                className="px-3 py-2 text-[13px] rounded-full bg-white border border-[#E3E2F0] focus:border-[#4F46E5] focus:outline-none">
                <option value="">All jurisdictions</option>
                {enums?.jurisdictions.map((j) => <option key={j.id} value={j.name}>{j.name}</option>)}
              </select>
            </>
          )}
        </div>

        {/* Content */}
        {tab === 'templates' ? (
          <TemplatesView templates={templates} bucket={templateBucket} search={search} />
        ) : loading ? (
          <div className="py-24 text-center text-[13px] text-[#9A9DB5]">Loading…</div>
        ) : tab === 'ndas' && view === 'board' ? (
          <BoardView columns={columns} busyId={busyId} onOpen={(n) => setDetailId(n.id)} onRecall={recall} onViewHistory={(n) => setHistoryCompany({ name: n.company_name ?? n.title ?? '' })} />
        ) : (
          <ListView rows={visibleRows} busyId={busyId} onOpen={(n) => setDetailId(n.id)} onRecall={recall} onViewHistory={(n) => setHistoryCompany({ name: n.company_name ?? n.title ?? '' })} />
        )}
      </div>

      {detailId != null && <NdaDrawer id={detailId} onClose={() => setDetailId(null)} />}
      {historyCompany && <CompanyHistoryModal companyName={historyCompany.name} localRows={rows} onClose={() => setHistoryCompany(null)} />}
      {recallTarget && <RecallConfirmModal nda={recallTarget} busy={busyId === recallTarget.id} onConfirm={confirmRecall} onClose={() => setRecallTarget(null)} />}
      {extendTarget && <ExtendModal nda={extendTarget} busy={busyId === extendTarget.id} onClose={() => setExtendTarget(null)} onExtend={doExtend} />}
    </div>
  );
}

function TemplatesView({ templates, bucket, search }: {
  templates: Tpl[]; bucket: 'fund_manager_entity' | 'category'; search: string;
}) {
  const q = search.trim().toLowerCase();
  const filtered = q ? templates.filter((t) => t.name.toLowerCase().includes(q)) : templates;
  if (filtered.length === 0) {
    return <div className="rounded-2xl bg-white border border-[#E9E8F3] py-24 text-center text-[13px] text-[#9A9DB5]">No templates yet.</div>;
  }

  const keyOf = (t: Tpl) => (bucket === 'category' ? (t.category ?? '—') : (t.fund_manager_entity ?? 'Unspecified'));
  const labelOf = (k: string) => (bucket === 'category' ? (CATEGORY_LABEL[k] ?? k) : k);

  const groups = new Map<string, Tpl[]>();
  for (const t of filtered) {
    const k = keyOf(t);
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(t);
  }
  const orderedKeys = [...groups.keys()].sort();

  return (
    <div className="space-y-7">
      {orderedKeys.map((k) => {
        const items = groups.get(k)!;
        return (
          <div key={k}>
            <div className="flex items-center gap-2.5 mb-3">
              <span className="text-[13px] font-bold" style={{ color: '#14234B' }}>{labelOf(k)}</span>
              <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full" style={{ color: '#6B6F86', background: '#EEEDF6' }}>{items.length}</span>
              <span className="flex-1 h-px" style={{ background: '#EEEDF6' }} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {items.map((t) => {
                // The "other" axis shown on the card.
                const cross = bucket === 'category' ? (t.fund_manager_entity ?? '—') : CATEGORY_LABEL[t.category ?? ''] ?? '—';
                const cm = CATEGORY_META[t.category ?? ''] ?? { fg: '#766F5D', bg: '#F1EFE9' };
                return (
                  <div key={t.id} className="rounded-xl bg-white border border-[#E9E8F3] p-4 hover:border-[#C7C9E6] transition-colors">
                    <div className="flex items-start gap-2.5">
                      <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: cm.bg }}>
                        <HiOutlineDocumentText className="w-4 h-4" style={{ color: cm.fg }} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold leading-snug" style={{ color: '#14234B' }}>{t.name}</p>
                        <p className="text-[12px] mt-0.5 truncate" style={{ color: '#9A9DB5' }}>{cross}</p>
                      </div>
                    </div>
                    {t.is_syndication && (
                      <span className="inline-flex items-center mt-3 px-2 py-0.5 rounded-full text-[11px] font-semibold" style={{ color: '#B0892A', background: '#FBF7EC' }}>
                        Syndication
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function SendNdaBtn() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  return (
    <div className="relative flex" ref={ref}>
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 pl-4 pr-3 py-2.5 text-[13px] font-semibold text-white rounded-l-full shadow-sm"
        style={{ background: '#14234B' }}
      >
        <HiPaperAirplane className="w-4 h-4" /> Send
      </button>
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center px-2.5 py-2.5 text-white rounded-r-full shadow-sm border-l"
        style={{ background: '#14234B', borderColor: 'rgba(255,255,255,0.25)' }}
      >
        <HiOutlineChevronDown className="w-3.5 h-3.5" />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-[220px] z-30 rounded-2xl bg-white shadow-xl p-1.5" style={{ border: '1px solid #E9E8F3' }}>
          <button
            onClick={() => { setOpen(false); router.push('/dashboard/nda/send'); }}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-medium text-left hover:bg-[#F6F5FC] transition-colors"
            style={{ color: '#3A3E57' }}
          >
            <HiPaperAirplane className="w-4 h-4 shrink-0" style={{ color: '#14234B' }} />
            Send NDA
          </button>
          <button
            onClick={() => { setOpen(false); router.push('/dashboard/nda/general'); }}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-medium text-left hover:bg-[#F6F5FC] transition-colors"
            style={{ color: '#3A3E57' }}
          >
            <HiOutlineDocumentText className="w-4 h-4 shrink-0" style={{ color: '#14234B' }} />
            Send general document
          </button>
        </div>
      )}
    </div>
  );
}

function AddTemplateBtn() {
  const router = useRouter();
  return (
    <button
      onClick={() => router.push('/dashboard/nda/templates?action=add')}
      className="flex items-center gap-2 px-4 py-2 text-[13px] font-semibold text-white rounded-full"
      style={{ background: '#14234B' }}
    >
      <HiOutlinePlus className="w-4 h-4" /> Add Template
    </button>
  );
}

function TabBtn({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className="px-4 py-2 text-[13px] font-semibold rounded-lg transition-colors"
      style={active ? { background: '#14234B', color: '#fff' } : { color: '#6B6F86' }}>{label}</button>
  );
}

function StatusDropdown({ value, onChange, summary, total }: {
  value: string; onChange: (s: string) => void;
  summary: Record<string, number>; total: number;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);

  const ALL_OPTIONS = [
    { key: '', label: 'All statuses', count: total, fg: '#4A4E66', bg: '#F4F4FB' },
    ...CHIP_STATUSES.map((s) => ({ key: s, label: STATUS_META[s].label, count: summary[s] ?? 0, fg: STATUS_META[s].fg, bg: STATUS_META[s].bg })),
  ];
  const active = ALL_OPTIONS.find((o) => o.key === value) ?? ALL_OPTIONS[0];

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold border bg-white transition-colors"
        style={value ? { background: active.bg, color: active.fg, borderColor: 'transparent' } : { color: '#4A4E66', borderColor: '#E3E2F0' }}>
        {value && <span className="w-2 h-2 rounded-full shrink-0" style={{ background: active.fg }} />}
        {active.label}
        <span className="text-[11px] font-bold" style={{ color: value ? `${active.fg}99` : '#9A9DB5' }}>{active.count}</span>
        <HiOutlineChevronDown className="w-3.5 h-3.5 ml-0.5" style={{ color: value ? active.fg : '#9A9DB5' }} />
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1.5 w-52 rounded-xl bg-white shadow-lg border border-[#E9E8F3] py-1 z-30">
          {ALL_OPTIONS.map((opt) => (
            <button key={opt.key} onClick={() => { onChange(opt.key); setOpen(false); }}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-2 text-[13px] hover:bg-[#F8F7FE] transition-colors"
              style={{ background: opt.key === value ? opt.bg : undefined }}
            >
              <div className="flex items-center gap-2">
                {opt.key
                  ? <span className="w-2 h-2 rounded-full shrink-0" style={{ background: opt.fg }} />
                  : <span className="w-2 h-2 rounded-full shrink-0 border-2" style={{ borderColor: '#9A9DB5' }} />
                }
                <span className="font-semibold" style={{ color: opt.fg }}>{opt.label}</span>
              </div>
              <span className="text-[12px] font-bold tabular-nums" style={{ color: opt.key ? opt.fg : '#9A9DB5', opacity: 0.7 }}>{opt.count}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function initials(name: string) {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

function ListView({ rows, busyId, onOpen, onRecall, onViewHistory }: {
  rows: Nda[]; busyId: number | null; onOpen: (n: Nda) => void;
  onRecall: (n: Nda) => void; onViewHistory: (n: Nda) => void;
}) {
  if (rows.length === 0) return <div className="rounded-2xl bg-white border border-[#E9E8F3] py-24 text-center text-[13px] text-[#9A9DB5]">Nothing here yet.</div>;
  const COLS = ['Company / Document', 'Sent On', 'Status', 'Signatories', 'Last Signing Date', ''];
  return (
    <div className="rounded-2xl bg-white border border-[#E9E8F3] overflow-hidden">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="text-left text-[11px] font-bold uppercase tracking-[0.08em] text-[#9A9DB5] border-b border-[#EEEDF6]">
            {COLS.map((c, i) => <th key={i} className={`px-5 py-3.5 ${i === COLS.length - 1 ? 'text-right' : ''}`}>{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((n) => {
            const sub = [synthRef(n), n.nda_type ? (NDA_TYPE_LABEL[n.nda_type] ?? n.nda_type) : null].filter(Boolean).join(' · ');
            const companyName = n.company_name ?? n.title ?? `NDA #${n.id}`;
            return (
              <tr key={n.id} onClick={() => onOpen(n)} className="border-b border-[#F4F3FA] hover:bg-[#FAFAFE] cursor-pointer last:border-b-0">
                {/* Company */}
                <td className="px-5 py-3.5">
                  <div className="font-semibold text-[14px]" style={{ color: '#14234B' }}>{companyName}</div>
                  <div className="text-[12px] mt-0.5" style={{ color: '#9A9DB5' }}>{sub}</div>
                </td>
                {/* Sent On */}
                <td className="px-5 py-3.5 text-[12px] font-mono" style={{ color: '#6B6F86' }}>{fmtDate(n.created_at)}</td>
                {/* Status */}
                <td className="px-5 py-3.5"><StatusPill status={n.status} /></td>
                {/* Signatories — placeholder; real data comes from drawer */}
                <td className="px-5 py-3.5">
                  <span className="text-[12px]" style={{ color: '#9A9DB5' }}>—</span>
                </td>
                {/* Last signing date */}
                <td className="px-5 py-3.5 text-[12px] font-mono" style={{ color: '#6B6F86' }}>
                  {fmtDate(n.last_status_at)}
                </td>
                {/* Actions */}
                <td className="px-5 py-3.5 text-right" onClick={e => e.stopPropagation()}>
                  <RowMenu nda={n} busy={busyId === n.id} onOpen={onOpen} onRecall={onRecall} onViewHistory={onViewHistory} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Badge({ label, color }: { label: string; color: string }) {
  return (
    <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full border" style={{ color, borderColor: color }}>
      {label}
    </span>
  );
}

function RowMenu({ nda, busy, onOpen, onRecall, onViewHistory }: {
  nda: Nda; busy: boolean;
  onOpen: (n: Nda) => void; onRecall: (n: Nda) => void; onViewHistory: (n: Nda) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h);
  }, []);

  const ip = nda.status === 'in_progress';
  const recalled = nda.status === 'recalled';

  function item(label: string, icon: React.ReactNode, onClick: () => void, badge?: React.ReactNode, danger = false) {
    return (
      <button
        disabled={busy}
        onClick={() => { setOpen(false); onClick(); }}
        className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-[13px] text-left rounded-xl hover:bg-[#F6F5FC] transition-colors disabled:opacity-30"
        style={{ color: danger ? '#C0392B' : '#14234B' }}
      >
        <span style={{ color: danger ? '#C0392B' : '#14234B' }}>{icon}</span>
        {label}
        {badge}
      </button>
    );
  }

  return (
    <div className="relative inline-block" ref={ref}>
      <button onClick={() => setOpen(o => !o)} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-[#F1EFFA]" style={{ color: '#8488A8' }}>
        <HiOutlineEllipsisVertical className="w-5 h-5" />
      </button>
      {open && (
        <div className="absolute right-0 mt-1 w-[220px] z-20 rounded-2xl bg-white shadow-xl p-1.5" style={{ border: '1px solid #E9E8F3' }}>
          {item('View document',  <HiOutlineCheckCircle className="w-4 h-4" />,        () => router.push(`/dashboard/nda/upload-signed`))}
          {item('View history',   <HiOutlineClock className="w-4 h-4" />,              () => onViewHistory(nda))}
          <div className="my-1 mx-2" style={{ borderTop: '1px solid #F0EFF8' }} />
          {recalled
            ? item('Edit and resend', <HiOutlineArrowUturnLeft className="w-4 h-4" />, () => router.push(`/dashboard/nda/edit-resend?id=${nda.id}`))
            : ip
              ? item('Recall NDA', <HiOutlineArrowUturnLeft className="w-4 h-4" />, () => onRecall(nda),
                  <Badge label="live only" color="#C0392B" />,
                  true,
                )
              : null
          }
        </div>
      )}
    </div>
  );
}

function BoardView({ columns, busyId, onOpen, onRecall, onViewHistory }: {
  columns: Record<string, Nda[]>; busyId: number | null;
  onOpen: (n: Nda) => void; onRecall: (n: Nda) => void; onViewHistory: (n: Nda) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
      {BOARD_STATUSES.map((s) => {
        const items = columns[s] ?? [];
        return (
          <div key={s} className="rounded-2xl border border-[#E9E8F3] p-3 min-h-[220px]" style={{ background: '#FAFAFE' }}>
            <div className="flex items-center justify-between px-1 mb-2.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide" style={{ color: STATUS_META[s].fg }}>
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: STATUS_META[s].fg }} />{STATUS_META[s].label}
              </span>
              <span className="text-[11px] font-mono text-[#9A9DB5]">{items.length}</span>
            </div>
            <div className="space-y-2">
              {items.map((n) => (
                <div key={n.id} className="rounded-xl bg-white border border-[#E9E8F3] hover:border-[#C7C9E6] cursor-pointer" onClick={() => onOpen(n)}>
                  <div className="px-3.5 pt-3 pb-2">
                    <p className="text-[13px] font-semibold truncate" style={{ color: '#14234B' }}>{n.company_name ?? n.title ?? `NDA #${n.id}`}</p>
                    <p className="text-[11px] mt-1 font-mono" style={{ color: '#9A9DB5' }}>{synthRef(n)} · Sign by {fmtDate(n.date_till_signed)}</p>
                  </div>
                  <div className="flex justify-end px-2 pb-1.5" onClick={e => e.stopPropagation()}>
                    <RowMenu nda={n} busy={busyId === n.id} onOpen={onOpen} onRecall={onRecall} onViewHistory={onViewHistory} />
                  </div>
                </div>
              ))}
              {items.length === 0 && <p className="text-[11px] text-[#B7B9CC] text-center py-5">—</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ExtendModal({ nda, busy, onClose, onExtend }: { nda: Nda; busy: boolean; onClose: () => void; onExtend: (n: Nda, date: string) => void }) {
  const [date, setDate] = useState('');
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl shadow-xl w-full max-w-[400px] p-6">
        <div className="flex items-start justify-between mb-4">
          <h3 className="text-[17px] font-bold" style={{ color: '#14234B' }}>Extend signing deadline</h3>
          <button onClick={onClose} className="w-8 h-8 rounded-md flex items-center justify-center text-[#6B7280] hover:bg-[#F9FAFB]"><HiOutlineXMark className="w-5 h-5" /></button>
        </div>
        <p className="text-[12px] text-[#6B6F86] mb-3">{nda.company_name ?? `NDA #${nda.id}`} — current: {fmtDate(nda.date_till_signed)}</p>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
          className="w-full px-3 py-2 text-[13px] rounded-md border border-[#E5E7EB] focus:border-[#4F46E5] focus:outline-none" />
        <div className="flex gap-3 mt-5">
          <button onClick={onClose} className="flex-1 py-2.5 text-[13px] font-semibold text-[#374151] border border-[#E5E7EB] rounded-md hover:bg-[#F9FAFB]">Cancel</button>
          <button disabled={!date || busy} onClick={() => onExtend(nda, date)}
            className="flex-1 py-2.5 text-[13px] font-semibold text-white rounded-md disabled:opacity-50" style={{ background: '#14234B' }}>{busy ? 'Extending…' : 'Extend'}</button>
        </div>
      </div>
    </div>
  );
}

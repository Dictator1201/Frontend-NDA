'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlinePlus,
  HiOutlineLink,
  HiOutlineCalendarDays,
  HiOutlinePaperAirplane,
  HiOutlineDocumentText,
  HiOutlineBell,
  HiOutlineArrowUpTray,
  HiOutlineEye,
  HiOutlineArrowUturnLeft,
  HiOutlineCheckCircle,
  HiOutlineFolderOpen,
  HiOutlineInbox,
  HiOutlineCircleStack,
  HiOutlineArrowTopRightOnSquare,
  HiOutlineClock,
} from 'react-icons/hi2';
import { SendLinkModal } from './SendLinkModal';
import { PDFViewerModal } from './PDFViewerModal';
import { SendBackModal } from './SendBackModal';
import { ApproveConfirmModal } from './ApproveConfirmModal';
import { RemindModal } from './RemindModal';
import { UploadFileModal } from './UploadFileModal';
import { BulkSendBackModal } from './BulkSendBackModal';
import { BulkRemindModal } from './BulkRemindModal';
import { ExtendExpiryModal } from './ExtendExpiryModal';
import { AddDocumentsModal } from './AddDocumentsModal';
import { InboxPanel } from './InboxPanel';
import { DataLakePanel } from './DataLakePanel';
import { useLogger } from '@/lib/client/use-logger';

interface Lake {
  id: string;
  name: string;
  display_order: number;
  document_count: number;
  active_link_id: string | null;
  active_link_expiry: string | null;
}

interface DocItem {
  id: string;
  doc_name: string;
  file_name: string | null;
  description: string;
  portal: string;
  required: boolean;
  status: string;
  ss_uri: string | null;
  remark: string | null;
  approved_by_id: string | null;
  approved_at: string | null;
  sent_back_by_id: string | null;
  sent_back_at: string | null;
  added_by_id: string | null;
}

interface TemplateItem {
  id: string;
  doc_name: string;
  description: string | null;
}

interface Recipient {
  borrower_id: string;
  email: string;
  name: string | null;
  type: string;
}

interface LinkItem {
  id: string;
  lake_id: string;
  facility_id: string;
  token: string;
  status: string;
  expiry: string;
  created_at: string;
  recipients: Recipient[];
}

interface IrlTabProps {
  facilityId: string;
  companyId: string;
  lakeNameFilter?: string;
}

type View = 'documents' | 'inbox' | 'datalake';

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function getPortalBase(): string {
  return typeof window !== 'undefined' ? `${window.location.origin}/externalPortal` : '/externalPortal';
}

export function IrlTab({ facilityId, companyId, lakeNameFilter }: IrlTabProps) {
  const log = useLogger({ facilityId });

  const [lakes, setLakes] = useState<Lake[]>([]);
  const [activeLakeId, setActiveLakeId] = useState<string | null>(null);
  const [lakesLoading, setLakesLoading] = useState(true);
  const [view, setView] = useState<View>('documents');

  const [docs, setDocs] = useState<DocItem[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [docsKey, setDocsKey] = useState(0);

  const [activeLink, setActiveLink] = useState<LinkItem | null>(null);
  const [linkLoading, setLinkLoading] = useState(false);
  const [linksKey, setLinksKey] = useState(0);
  const [copyFeedback, setCopyFeedback] = useState(false);

  // Templates prefetched when lake changes so AddDocumentModal opens instantly
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(false);

  // Tab badge counts
  const [inboxCount, setInboxCount] = useState(0);
  const [dataLakeCount, setDataLakeCount] = useState(0);

  // Modals
  const [sendLinkOpen, setSendLinkOpen] = useState(false);
  const [extendExpiryOpen, setExtendExpiryOpen] = useState(false);
  const [addDocOpen, setAddDocOpen] = useState(false);
  const [reviewDoc, setReviewDoc] = useState<DocItem | null>(null);
  const [sendBackDoc, setSendBackDoc] = useState<DocItem | null>(null);
  const [approveDoc, setApproveDoc] = useState<DocItem | null>(null);
  const [remindDoc, setRemindDoc] = useState<DocItem | null>(null);
  const [uploadDoc, setUploadDoc] = useState<DocItem | null>(null);
  const [bulkSendBackOpen, setBulkSendBackOpen] = useState(false);
  const [bulkRemindOpen, setBulkRemindOpen] = useState(false);

  // Bulk selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Header row scroll arrows
  const headerRef = useRef<HTMLDivElement>(null);
  const [headerCanLeft, setHeaderCanLeft] = useState(false);
  const [headerCanRight, setHeaderCanRight] = useState(false);

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const recalc = () => {
      setHeaderCanLeft(el.scrollLeft > 4);
      setHeaderCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    };
    recalc();
    el.addEventListener('scroll', recalc, { passive: true });
    window.addEventListener('resize', recalc);
    return () => { el.removeEventListener('scroll', recalc); window.removeEventListener('resize', recalc); };
  }, []);

  const loadLakes = useCallback(async () => {
    try {
      const res = await fetch(`/api/irl/${facilityId}/lakes`);
      if (!res.ok) return;
      const json = await res.json();
      const all: Lake[] = json.response ?? [];
      const list = lakeNameFilter ? all.filter((l) => l.name === lakeNameFilter) : all;
      setLakes(list);
      if (list.length > 0) {
        setActiveLakeId((prev) => {
          // Filtered view: always pick the matching lake (filter is fixed per instance)
          if (lakeNameFilter) return list[0].id;
          // Unfiltered: keep existing valid selection, otherwise pick first
          if (prev !== null && list.some((l) => l.id === prev)) return prev;
          return list[0].id;
        });
      }
    } finally {
      setLakesLoading(false);
    }
  }, [facilityId, lakeNameFilter]);

  useEffect(() => { loadLakes(); }, [loadLakes]);

  // When facility changes, reset lake selection so the new facility's first lake auto-selects
  useEffect(() => { setActiveLakeId(null); }, [facilityId]);

  // Load tab badge counts once on mount
  useEffect(() => {
    fetch(`/api/irl/${facilityId}/inbox?page=1&pageSize=1`)
      .then((r) => r.json())
      .then((d) => setInboxCount(d?.response?.count ?? 0))
      .catch(() => {});
    fetch(`/api/irl/${facilityId}/data-lake`)
      .then((r) => r.json())
      .then((d) => setDataLakeCount((d?.response ?? []).length))
      .catch(() => {});
  }, [facilityId]);

  // Load docs when lake changes
  useEffect(() => {
    if (activeLakeId === null) { setDocs([]); return; }
    let cancelled = false;
    (async () => {
      setDocsLoading(true);
      setSelectedIds(new Set());
      try {
        const res = await fetch(`/api/irl/${facilityId}/lakes/${activeLakeId}/documents`);
        if (!res.ok || cancelled) return;
        const json = await res.json();
        if (!cancelled) setDocs(json.response ?? []);
      } finally {
        if (!cancelled) setDocsLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [facilityId, activeLakeId, docsKey]);

  // Prefetch templates when lake changes so AddDocumentModal opens instantly
  useEffect(() => {
    if (activeLakeId === null) { setTemplates([]); return; }
    let cancelled = false;
    (async () => {
      setTemplatesLoading(true);
      try {
        const res = await fetch(`/api/irl/${facilityId}/lakes/${activeLakeId}/templates`);
        if (!res.ok || cancelled) return;
        const json = await res.json();
        if (!cancelled) setTemplates(json.response ?? []);
      } finally {
        if (!cancelled) setTemplatesLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [facilityId, activeLakeId]);

  // Load active link when lake changes
  useEffect(() => {
    if (activeLakeId === null) { setActiveLink(null); return; }
    let cancelled = false;
    (async () => {
      setLinkLoading(true);
      try {
        const res = await fetch(`/api/irl/${facilityId}/lakes/${activeLakeId}/links`);
        if (!res.ok || cancelled) return;
        const json = await res.json();
        const list: LinkItem[] = json.response ?? [];
        if (!cancelled) setActiveLink(list.find((l) => l.status === 'active') ?? null);
      } finally {
        if (!cancelled) setLinkLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [facilityId, activeLakeId, linksKey]);

  const refreshAll = () => { loadLakes(); setDocsKey((k) => k + 1); };

  const activeLake = lakes.find((l) => l.id === activeLakeId) ?? null;
  const uploadRoomUrl = activeLink ? `${getPortalBase()}/${activeLink.token}` : null;

  const pendingCount   = docs.filter((d) => d.status === 'pending').length;
  const uploadedCount  = docs.filter((d) => d.status === 'uploaded').length;
  const approvedCount  = docs.filter((d) => d.status === 'approved').length;
  const sentBackCount  = docs.filter((d) => d.status === 'sent_back').length;
  const totalCount     = docs.length;
  const submittedCount = uploadedCount + approvedCount;
  const progressPct    = totalCount > 0 ? Math.round((submittedCount / totalCount) * 100) : 0;

  const allSelected  = docs.length > 0 && selectedIds.size === docs.length;
  const someSelected = selectedIds.size > 0 && !allSelected;
  const selectAllRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = someSelected;
  }, [someSelected]);
  const toggleSelectAll = () => setSelectedIds(allSelected ? new Set() : new Set(docs.map((d) => d.id)));
  const toggleSelect = (id: string) => setSelectedIds((prev) => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });

  const selectedDocs     = docs.filter((d) => selectedIds.has(d.id));
  const sendBackEligible = selectedDocs.filter((d) => d.status === 'uploaded');
  const remindEligible   = selectedDocs.filter((d) => d.status === 'pending' || d.status === 'sent_back');
  const allPendingDocs   = docs.filter((d) => d.status === 'pending' || d.status === 'sent_back');

  const handleCopyLink = async () => {
    if (!uploadRoomUrl) return;
    try {
      await navigator.clipboard.writeText(uploadRoomUrl);
      setCopyFeedback(true);
      setTimeout(() => setCopyFeedback(false), 1500);
      log('LINK_COPIED', { lakeId: activeLakeId, linkId: activeLink?.id });
    } catch { /* ignore */ }
  };

  const handleApproved = (docId: string) => {
    setDocs((prev) => prev.map((d) => d.id === docId ? { ...d, status: 'approved' } : d));
    loadLakes();
  };

  const handleSentBack = (docId: string) => {
    setDocs((prev) => prev.map((d) => d.id === docId ? { ...d, status: 'sent_back' } : d));
    loadLakes();
  };

  const recipients = activeLink?.recipients ?? [];

  const tabs = [
    { key: 'documents' as View, label: 'IRL',       Icon: HiOutlineFolderOpen,  count: lakes.length },
    { key: 'inbox'     as View, label: 'Inbox',     Icon: HiOutlineInbox,       count: inboxCount   },
    { key: 'datalake'  as View, label: 'Data Lake', Icon: HiOutlineCircleStack, count: dataLakeCount },
  ];

  return (
    <div className="w-full flex flex-col h-full min-h-0 bg-[#F9FAFB]">

      {/* Header strip — scrollable single row with < > arrows */}
      <div className="bg-white border-b border-[#E5E6EC] shrink-0 h-[44px] relative">
        <div ref={headerRef} className="px-6 flex items-center gap-4 h-full overflow-x-auto scrollbar-hide">
          {/* Left: title + stats */}
          <div className="flex items-center gap-4 shrink-0">
            <div className="flex items-center gap-2 shrink-0">
              <HiOutlineFolderOpen className="w-4 h-4 text-indigo-600" />
              <h2 className="text-sm font-semibold text-[#111827]">Data Repository</h2>
            </div>
            <div className="h-4 w-px bg-[#E5E6EC] shrink-0" />
            {!lakesLoading && (
              <div className="flex items-center gap-3 text-xs shrink-0">
                <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#F3F4F6] text-[#374151]">
                  <span className="font-semibold">{totalCount}</span>
                  <span className="text-[11px] uppercase tracking-wide opacity-70">Total</span>
                </div>
                <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#F9FAFB] text-[#374151]">
                  <span className="font-semibold">{pendingCount}</span>
                  <span className="text-[11px] uppercase tracking-wide opacity-70">Pending</span>
                </div>
                <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                  <span className="font-semibold">{approvedCount}</span>
                  <span className="text-[11px] uppercase tracking-wide opacity-70">Approved</span>
                </div>
              </div>
            )}
          </div>

          <div className="h-4 w-px bg-[#E5E6EC] shrink-0" />

          {/* Sub-tabs */}
          <div className="flex gap-1 h-full shrink-0">
            {tabs.map(({ key, label, Icon, count }) => (
              <button
                key={key}
                onClick={() => { setView(key); log('TAB_SWITCHED', { tab: key }); }}
                className={`flex items-center gap-1.5 px-3 text-sm font-medium border-b-2 transition-colors h-full ${
                  view === key
                    ? 'border-indigo-600 text-indigo-700'
                    : 'border-transparent text-[#6B7280] hover:text-[#374151]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
                <span className={`px-1.5 py-0.5 text-[10px] font-semibold rounded ${
                  view === key ? 'bg-indigo-100 text-indigo-700' : 'bg-[#F3F4F6] text-[#6B7280]'
                }`}>
                  {count}
                </span>
              </button>
            ))}
          </div>
        </div>

        {headerCanLeft && (
          <>
            <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-white to-transparent" />
            <button
              onClick={() => headerRef.current?.scrollBy({ left: -200, behavior: 'smooth' })}
              aria-label="Scroll left"
              className="absolute left-1 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center bg-white border border-[#E5E6EC] text-[#6B7280] hover:text-[#374151] shadow-sm z-10"
            >
              <HiOutlineChevronLeft className="w-3.5 h-3.5" />
            </button>
          </>
        )}
        {headerCanRight && (
          <>
            <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-white to-transparent" />
            <button
              onClick={() => headerRef.current?.scrollBy({ left: 200, behavior: 'smooth' })}
              aria-label="Scroll right"
              className="absolute right-1 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center bg-white border border-[#E5E6EC] text-[#6B7280] hover:text-[#374151] shadow-sm z-10"
            >
              <HiOutlineChevronRight className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>

      {/* Content area */}
      <div className="flex-1 overflow-y-auto min-h-0">

        {lakesLoading && (
          <div className="flex items-center justify-center h-48">
            <div className="w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {!lakesLoading && view === 'inbox' && (
          <div className="p-6"><InboxPanel facilityId={facilityId} /></div>
        )}

        {!lakesLoading && view === 'datalake' && (
          <div className="p-6"><DataLakePanel facilityId={facilityId} /></div>
        )}

        {!lakesLoading && view === 'documents' && (() => {
          // Template-specific copy (matches DrlChecklistInline readyToSendCopyFor)
          const isCam    = lakeNameFilter === 'CAM IRL';
          const preReq   = isCam ? 'TS signed' : 'NDA signed';
          const readySub = isCam
            ? 'TS signed — ready to send the CAM IRL request'
            : 'NDA signed — ready to send the IRL request';
          const btnReady   = isCam ? 'Send CAM IRL' : 'Send IRL';
          const btnManage  = isCam ? 'Manage CAM IRL' : 'Manage IRL';

          // Banner state
          const receivedAny  = submittedCount > 0;
          const allApproved  = totalCount > 0 && approvedCount === totalCount;
          const bannerTone   = allApproved || receivedAny
            ? { bg: 'bg-indigo-50', border: 'border-indigo-200', text: 'text-indigo-800' }
            : { bg: 'bg-indigo-50', border: 'border-indigo-200', text: 'text-indigo-800' };
          const bannerTitle  = allApproved
            ? 'All approved — ready for next stage'
            : receivedAny
              ? 'Documents Received — In Review'
              : 'Ready to Send';
          const bannerSub    = allApproved
            ? `${approvedCount} of ${totalCount} documents approved · ${activeLake?.name ?? ''} complete`
            : receivedAny
              ? `${approvedCount} of ${totalCount} documents approved`
              : linkLoading ? 'Checking link status…' : activeLink ? preReq : readySub;

          // Progress card state
          const awaitingCount = pendingCount; // pending + sent_back treated as "awaiting"
          const progressAllDone = allApproved;
          const progressCardBg  = progressAllDone ? 'bg-indigo-50 border-indigo-200' : 'bg-[#F9FAFB] border-[#E5E7EB]';

          // Stage badge
          const stageBadge = allApproved
            ? { label: 'Complete', cls: 'bg-indigo-50 text-indigo-700' }
            : receivedAny
              ? { label: 'In progress', cls: 'bg-indigo-50 text-indigo-700' }
              : { label: 'Awaiting submission', cls: 'bg-[#F3F4F6] text-[#6B7280]' };

          return (
            <div className={`p-6 ${!lakeNameFilter && lakes.length > 1 ? 'grid grid-cols-[280px_1fr] gap-4 items-start' : 'space-y-4'}`}>

              {/* Lake rail */}
              {!lakeNameFilter && lakes.length > 1 && (
                <aside className="bg-white border border-[#E5E7EB] rounded-xl p-2 space-y-0.5 self-start">
                  {lakes.map((lake) => {
                    const isActive = activeLakeId === lake.id;
                    return (
                      <button
                        key={lake.id}
                        onClick={() => { setActiveLakeId(lake.id); log('LAKE_SELECTED', { lakeId: lake.id, lakeName: lake.name }); }}
                        className={`w-full flex items-center justify-between px-2 py-1.5 text-sm rounded-md transition ${
                          isActive ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'text-[#374151] hover:bg-[#F9FAFB]'
                        }`}
                      >
                        <span className="truncate">{lake.name}</span>
                        <span className={`text-[11px] px-1.5 py-0.5 rounded ${
                          isActive ? 'bg-indigo-100 text-indigo-700' : 'bg-[#F3F4F6] text-[#6B7280]'
                        }`}>
                          {isActive ? totalCount : lake.document_count}
                        </span>
                      </button>
                    );
                  })}
                </aside>
              )}

              {/* Main content */}
              <div className="space-y-4 min-w-0">
                {activeLakeId === null ? (
                  <div className="flex items-center justify-center h-48 text-sm text-[#9CA3AF]">
                    Select a lake to view documents.
                  </div>
                ) : (
                  <>
                    {/* 1. Status Banner */}
                    <div className={`rounded-2xl border p-5 flex items-center justify-between gap-4 ${bannerTone.bg} ${bannerTone.border}`}>
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-xl bg-white border flex items-center justify-center shrink-0 ${bannerTone.border}`}>
                          {allApproved
                            ? <HiOutlineCheckCircle className={`w-5 h-5 ${bannerTone.text}`} />
                            : <HiOutlineFolderOpen className={`w-5 h-5 ${bannerTone.text}`} />}
                        </div>
                        <div>
                          <p className={`font-semibold text-sm ${bannerTone.text}`}>{bannerTitle}</p>
                          {bannerSub && <p className="text-xs text-[#6B7280] mt-0.5">{bannerSub}</p>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {uploadRoomUrl && (
                          <a
                            href={uploadRoomUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#374151] bg-white border border-[#D1D5DB] rounded-xl hover:bg-[#F9FAFB] transition-colors"
                          >
                            <HiOutlineArrowTopRightOnSquare className="w-3.5 h-3.5" />
                            Preview Upload Room
                          </a>
                        )}
                        {activeLink && (
                          <>
                            <button
                              onClick={handleCopyLink}
                              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#374151] bg-white border border-[#D1D5DB] rounded-xl hover:bg-[#F9FAFB]"
                            >
                              <HiOutlineLink className="w-3.5 h-3.5" />
                              {copyFeedback ? 'Copied!' : 'Copy Link'}
                            </button>
                            <button
                              onClick={() => { setExtendExpiryOpen(true); log('MODAL_OPENED', { modal: 'extend_expiry', lakeId: activeLakeId, linkId: activeLink?.id }); }}
                              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#374151] bg-white border border-[#D1D5DB] rounded-xl hover:bg-[#F9FAFB]"
                            >
                              <HiOutlineCalendarDays className="w-3.5 h-3.5" />
                              Extend Expiry
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => { setSendLinkOpen(true); log('MODAL_OPENED', { modal: 'send_link', lakeId: activeLakeId, hasActiveLink: !!activeLink }); }}
                          className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors"
                        >
                          <HiOutlinePaperAirplane className="w-3.5 h-3.5" />
                          {activeLink ? btnManage : btnReady}
                        </button>
                      </div>
                    </div>

                    {/* 2. Progress card — pending info + remind + progress bar */}
                    {!docsLoading && totalCount > 0 && (
                      <div className={`rounded-2xl border p-5 ${progressCardBg}`}>
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-start gap-3">
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                              progressAllDone ? 'bg-indigo-500 text-white' : 'bg-[#6B7280] text-white'
                            }`}>
                              {progressAllDone
                                ? <HiOutlineCheckCircle className="w-5 h-5" />
                                : <HiOutlineClock className="w-5 h-5" />}
                            </div>
                            <div>
                              <p className={`text-sm font-bold ${progressAllDone ? 'text-indigo-800' : 'text-[#111827]'}`}>
                                {progressAllDone
                                  ? `All ${totalCount} documents approved`
                                  : `${awaitingCount} of ${totalCount} document${awaitingCount === 1 ? '' : 's'} pending`}
                              </p>
                              <p className="text-[11px] text-[#6B7280] mt-0.5">
                                {uploadedCount} uploaded · {approvedCount} approved · {pendingCount} awaiting borrower upload
                                {sentBackCount > 0 && ` · ${sentBackCount} sent back`}
                              </p>
                              {!progressAllDone && awaitingCount > 0 && (
                                <p className="text-[11px] text-[#374151] mt-1.5">
                                  Send a reminder for individual pending docs below, or nudge the borrower for all outstanding items at once.
                                </p>
                              )}
                            </div>
                          </div>
                          {!progressAllDone && allPendingDocs.length > 0 && (
                            <button
                              onClick={() => { setBulkRemindOpen(true); log('MODAL_OPENED', { modal: 'bulk_remind', lakeId: activeLakeId, pendingCount: allPendingDocs.length }); }}
                              className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-[#6B7280] hover:bg-[#4B5563] rounded-xl transition-colors shadow-sm shrink-0"
                            >
                              <HiOutlinePaperAirplane className="w-3.5 h-3.5" />
                              Remind for all {allPendingDocs.length} pending
                            </button>
                          )}
                        </div>

                        <div className="mt-4 pt-3 border-t border-[#E5E7EB]/60">
                          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-[#9CA3AF] mb-1.5">
                            <span>Submission Progress</span>
                            <span className="font-mono">{submittedCount}/{totalCount}</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-[#E5E7EB] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                progressAllDone
                                  ? 'bg-indigo-500'
                                  : 'bg-gradient-to-r from-[#9CA3AF] via-[#9CA3AF] to-indigo-400'
                              }`}
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 3. Documents list */}
                    <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-sm overflow-hidden">
                      {/* Header */}
                      <div className="px-5 py-4 border-b border-[#F3F4F6] flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          {docs.length > 0 && (
                            <input
                              ref={selectAllRef}
                              type="checkbox"
                              checked={allSelected}
                              onChange={toggleSelectAll}
                              className="w-4 h-4 accent-indigo-700 cursor-pointer shrink-0"
                              title={allSelected ? 'Deselect all' : 'Select all'}
                            />
                          )}
                          <h3 className="text-sm font-bold text-[#111827]">Documents ({totalCount})</h3>
                          {receivedAny && (
                            <>
                              <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                                {submittedCount}/{totalCount} received
                              </span>
                              {awaitingCount > 0 && (
                                <span className="text-[11px] font-semibold text-[#374151] bg-[#F3F4F6] px-2 py-0.5 rounded">
                                  {awaitingCount} pending
                                </span>
                              )}
                            </>
                          )}
                          {submittedCount > 0 && (
                            <button
                              onClick={() => selectedIds.size === submittedCount
                                ? setSelectedIds(new Set())
                                : setSelectedIds(new Set(docs.filter((d) => d.status === 'uploaded' || d.status === 'approved').map((d) => d.id)))}
                              className="text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50 px-2 py-0.5 rounded"
                            >
                              {selectedIds.size > 0 ? 'Clear selection' : `Select all received (${submittedCount})`}
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {selectedIds.size > 0 && (
                            <>
                              <span className="text-xs text-[#6B7280]">{selectedIds.size} selected</span>
                              <button
                                onClick={() => { setBulkRemindOpen(true); log('MODAL_OPENED', { modal: 'bulk_remind', lakeId: activeLakeId, selectedCount: remindEligible.length }); }}
                                disabled={remindEligible.length === 0}
                                className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#374151] hover:bg-[#F9FAFB] rounded-md disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                <HiOutlineBell className="w-3.5 h-3.5" />
                                Remind ({remindEligible.length})
                              </button>
                              <button
                                onClick={() => { setBulkSendBackOpen(true); log('MODAL_OPENED', { modal: 'bulk_send_back', lakeId: activeLakeId, selectedCount: sendBackEligible.length }); }}
                                disabled={sendBackEligible.length === 0}
                                className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#374151] hover:bg-[#F9FAFB] rounded-md disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                <HiOutlineArrowUturnLeft className="w-3.5 h-3.5" />
                                Send Back ({sendBackEligible.length})
                              </button>
                            </>
                          )}
                          <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${stageBadge.cls}`}>
                            {stageBadge.label}
                          </span>
                          <button
                            onClick={() => { setAddDocOpen(true); log('MODAL_OPENED', { modal: 'add_documents', lakeId: activeLakeId }); }}
                            className="flex items-center gap-1 text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-2.5 py-1 rounded-full"
                          >
                            <HiOutlinePlus className="w-3 h-3" /> Add Documents
                          </button>
                        </div>
                      </div>

                      {docsLoading && (
                        <div className="flex items-center justify-center py-10">
                          <div className="w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                        </div>
                      )}

                      {!docsLoading && docs.length === 0 && (
                        <div className="px-5 py-12 flex flex-col items-center gap-2 text-center">
                          <HiOutlineDocumentText className="w-8 h-8 text-[#D1D5DB]" />
                          <p className="text-sm text-[#6B7280]">No documents in this lake yet.</p>
                        </div>
                      )}

                      {/* Document rows — all 5 affordances always visible, disabled when not applicable */}
                      {!docsLoading && docs.length > 0 && (
                        <div className="divide-y divide-[#F3F4F6]">
                          {docs.map((doc, idx) => {
                            const isReceived  = doc.status === 'uploaded' || doc.status === 'approved';
                            const isApproved  = doc.status === 'approved';
                            const isSentBack  = doc.status === 'sent_back';
                            const isChecked   = selectedIds.has(doc.id);

                            const statusPill = (() => {
                              if (isApproved)  return { label: '✓ Approved', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
                              if (isReceived)  return { label: '↑ Uploaded', cls: 'bg-indigo-100 text-indigo-800 border-indigo-200' };
                              if (isSentBack)  return { label: '✕ Sent Back', cls: 'bg-red-50 text-red-700 border-red-200' };
                              return             { label: '○ Pending', cls: 'bg-[#F3F4F6] text-[#6B7280] border-[#E5E7EB]' };
                            })();

                            return (
                              <div
                                key={doc.id}
                                className={`px-5 py-3 hover:bg-[#F9FAFB] transition-colors ${isChecked ? 'bg-indigo-50/40' : ''}`}
                              >
                                <div className="flex items-center gap-3">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => toggleSelect(doc.id)}
                                    className="w-4 h-4 accent-indigo-700 cursor-pointer shrink-0"
                                  />
                                  <span className="text-[11px] font-bold text-[#9CA3AF] font-mono w-6 shrink-0">
                                    {String(idx + 1).padStart(2, '0')}
                                  </span>

                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-baseline gap-2 flex-wrap min-w-0">
                                      <p className="text-sm font-semibold text-[#111827] truncate">{doc.doc_name}</p>
                                      {doc.file_name && (
                                        <span className="text-[11px] font-mono text-[#9CA3AF] truncate">· {doc.file_name}</span>
                                      )}
                                    </div>
                                    {doc.description && (
                                      <p className="text-[11px] text-[#6B7280] mt-0.5 truncate">{doc.description}</p>
                                    )}
                                    {isSentBack && doc.remark && (
                                      <div className="mt-1.5 mr-2 px-3 py-1.5 bg-red-50 border border-red-200 rounded-md">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-red-700 mr-1.5">Note to borrower</span>
                                        <span className="text-[11px] text-red-800 italic">{doc.remark}</span>
                                      </div>
                                    )}
                                  </div>

                                  {/* 1. Required / Optional badge */}
                                  {doc.required
                                    ? <span className="text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded shrink-0">Required</span>
                                    : <span className="text-[10px] font-bold text-[#6B7280] bg-[#F3F4F6] border border-[#E5E7EB] px-1.5 py-0.5 rounded shrink-0">Optional</span>
                                  }

                                  {/* 2. Preview — disabled until received */}
                                  <button
                                    onClick={() => { if (isReceived) { setReviewDoc(doc); log('MODAL_OPENED', { modal: 'review_doc', documentId: doc.id, docName: doc.doc_name, lakeId: activeLakeId }); } }}
                                    disabled={!isReceived}
                                    className={`flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-md transition-colors ${
                                      isReceived ? 'text-indigo-800 hover:bg-indigo-50' : 'text-[#D1D5DB] cursor-not-allowed'
                                    }`}
                                  >
                                    Preview <HiOutlineEye className="w-3 h-3" />
                                  </button>

                                  {/* 3. Send Back — disabled until received, and locked once approved */}
                                  <button
                                    onClick={() => { if (isReceived && !isApproved) { setSendBackDoc(doc); log('MODAL_OPENED', { modal: 'send_back_doc', documentId: doc.id, docName: doc.doc_name, lakeId: activeLakeId }); } }}
                                    disabled={!isReceived || isApproved}
                                    className={`flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-md transition-colors ${
                                      isReceived && !isApproved ? 'text-red-700 hover:bg-red-50' : 'text-[#D1D5DB] cursor-not-allowed'
                                    }`}
                                  >
                                    <HiOutlineArrowUturnLeft className="w-3 h-3" /> Send Back
                                  </button>

                                  {/* 4. Approve — disabled when not received or already approved */}
                                  <button
                                    onClick={() => { if (isReceived && !isApproved) { setApproveDoc(doc); log('MODAL_OPENED', { modal: 'approve_doc', documentId: doc.id, docName: doc.doc_name, lakeId: activeLakeId }); } }}
                                    disabled={!isReceived || isApproved}
                                    className={`flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-md transition-colors ${
                                      isApproved ? 'text-emerald-700 cursor-default'
                                      : isReceived ? 'text-emerald-700 hover:bg-emerald-50'
                                      : 'text-[#D1D5DB] cursor-not-allowed'
                                    }`}
                                  >
                                    <HiOutlineCheckCircle className="w-3 h-3" />
                                    {isApproved ? 'Approved' : 'Approve'}
                                  </button>

                                  {/* Upload link — shown when not yet received */}
                                  {!isReceived && (
                                    <button
                                      onClick={() => { setUploadDoc(doc); log('MODAL_OPENED', { modal: 'upload_doc', documentId: doc.id, docName: doc.doc_name, lakeId: activeLakeId }); }}
                                      className="flex items-center gap-1 text-[11px] font-semibold text-indigo-800 hover:bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-md"
                                    >
                                      <HiOutlineArrowUpTray className="w-3 h-3" /> Upload
                                    </button>
                                  )}

                                  {/* 5. Status pill — always visible */}
                                  <span className={`text-[11px] font-semibold border px-2.5 py-1 rounded-md shrink-0 ${statusPill.cls}`}>
                                    {statusPill.label}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })()}
      </div>

      {/* Modals — rendered via portal to escape stacking context / overflow clipping */}
      {typeof document !== 'undefined' && createPortal(
        <>
      {sendLinkOpen && activeLakeId !== null && (
        <SendLinkModal
          facilityId={facilityId}
          lakeId={activeLakeId}
          itemCount={totalCount}
          existingToken={activeLink?.token ?? null}
          onClose={() => setSendLinkOpen(false)}
          onSuccess={() => { setSendLinkOpen(false); loadLakes(); setDocsKey((k) => k + 1); setLinksKey((k) => k + 1); }}
        />
      )}

      {extendExpiryOpen && activeLink && (
        <ExtendExpiryModal
          link={activeLink}
          onClose={() => setExtendExpiryOpen(false)}
          onExtended={(newExpiry) => {
            setActiveLink((prev) => prev ? { ...prev, expiry: newExpiry } : prev);
            setExtendExpiryOpen(false);
          }}
        />
      )}

      {addDocOpen && activeLakeId !== null && (
        <AddDocumentsModal
          facilityId={facilityId}
          lakeId={activeLakeId}
          onClose={() => setAddDocOpen(false)}
          onSuccess={() => setDocsKey((k) => k + 1)}
          prefetchedTemplates={templates}
          prefetchedTemplatesLoading={templatesLoading}
          existingDocNames={docs.map((d) => d.doc_name)}
        />
      )}

      {reviewDoc && (
        <PDFViewerModal documentId={reviewDoc.id} docName={reviewDoc.doc_name} onClose={() => setReviewDoc(null)} />
      )}

      {sendBackDoc && (
        <SendBackModal
          documentId={sendBackDoc.id}
          docName={sendBackDoc.doc_name}
          recipients={recipients}
          onClose={() => setSendBackDoc(null)}
          onSentBack={(id) => { handleSentBack(id); setSendBackDoc(null); }}
        />
      )}

      {approveDoc && (
        <ApproveConfirmModal
          document={approveDoc}
          onClose={() => setApproveDoc(null)}
          onApproved={(id) => { handleApproved(id); setApproveDoc(null); }}
        />
      )}

      {remindDoc && (
        <RemindModal
          document={remindDoc}
          recipients={recipients}
          onClose={() => setRemindDoc(null)}
          onSent={() => setRemindDoc(null)}
        />
      )}

      {uploadDoc && (
        <UploadFileModal
          document={uploadDoc}
          onClose={() => setUploadDoc(null)}
          onUploaded={() => { setUploadDoc(null); refreshAll(); }}
        />
      )}

      {bulkSendBackOpen && sendBackEligible.length > 0 && (
        <BulkSendBackModal
          docs={sendBackEligible}
          onClose={() => setBulkSendBackOpen(false)}
          onDone={(updatedIds) => {
            setDocs((prev) => prev.map((d) => updatedIds.includes(d.id) ? { ...d, status: 'sent_back' } : d));
            setSelectedIds(new Set());
            setBulkSendBackOpen(false);
            loadLakes();
          }}
        />
      )}

      {bulkRemindOpen && (
        <BulkRemindModal
          docs={selectedIds.size > 0 ? remindEligible : allPendingDocs}
          onClose={() => setBulkRemindOpen(false)}
          onDone={() => { setSelectedIds(new Set()); setBulkRemindOpen(false); }}
        />
      )}
        </>,
        document.body,
      )}
    </div>
  );
}

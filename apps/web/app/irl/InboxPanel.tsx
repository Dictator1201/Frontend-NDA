'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  HiOutlineMagnifyingGlass,
  HiOutlineArrowUpTray,
  HiOutlineEnvelope,
  HiOutlineDocumentText,
  HiOutlineChevronDown,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
} from 'react-icons/hi2';

const PAGE_SIZE = 10;

interface InboxApiRow {
  id: string;
  document_id: string;
  doc_name: string | null;
  file_name: string | null;
  portal: string | null;
  status: string | null;
  age: string | null;
  created_at: string | null;
}

interface InboxRow {
  id: string;
  documentId: string;
  title: string;
  filename: string;
  sourceLabel: string;
  timeAgo: string;
  status: string;
  timestamp: string | null;
}

type SortDir = 'newest' | 'oldest';

const STATUS_LABEL: Record<string, string> = {
  uploaded:  'Document Uploaded',
  approved:  'Document Approved',
  sent_back: 'Sent Back for Revision',
  expired:   'Expired',
};

const STATUS_STYLE: Record<string, string> = {
  uploaded:  'bg-indigo-50 text-indigo-600 border border-indigo-100',
  approved:  'bg-emerald-50 text-emerald-700 border border-emerald-100',
  sent_back: 'bg-amber-50 text-amber-700 border border-amber-200',
  expired:   'bg-[#F3F4F6] text-[#6B7280] border border-[#E5E7EB]',
};

function mapRow(api: InboxApiRow): InboxRow {
  return {
    id: api.id,
    documentId: api.document_id,
    title: api.doc_name || 'Untitled document',
    filename: api.file_name || '',
    sourceLabel: api.portal || 'Document action',
    timeAgo: api.age || '',
    status: api.status || 'uploaded',
    timestamp: api.created_at,
  };
}

export function InboxPanel({ facilityId }: { facilityId: string }) {
  const [rows, setRows] = useState<InboxRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');
  const [sortDir, setSortDir] = useState<SortDir>('newest');
  const [sortOpen, setSortOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async (p = 1) => {
    setLoading(true); setError(null);
    try {
      const res = await fetch(`/api/irl/${facilityId}/inbox?page=${p}&pageSize=${PAGE_SIZE}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const data = json.response;
      const items: InboxApiRow[] = data?.results ?? [];
      setRows(items.map(mapRow));
      setTotalCount(data?.count ?? items.length);
      setPage(p);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load inbox');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [facilityId]);

  useEffect(() => { load(); }, [load]);

  const visibleRows = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    let filtered = rows;
    if (q) {
      filtered = rows.filter((r) =>
        r.title.toLowerCase().includes(q) || r.filename.toLowerCase().includes(q) || r.sourceLabel.toLowerCase().includes(q)
      );
    }
    return [...filtered].sort((a, b) => {
      const ta = a.timestamp ?? '';
      const tb = b.timestamp ?? '';
      return sortDir === 'newest' ? tb.localeCompare(ta) : ta.localeCompare(tb);
    });
  }, [rows, searchText, sortDir]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const rangeStart = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, totalCount);

  const inferIcon = (portal: string) => {
    const v = portal.toLowerCase();
    if (v.includes('email')) return <HiOutlineEnvelope className="w-4 h-4 text-indigo-600" />;
    return <HiOutlineArrowUpTray className="w-4 h-4 text-emerald-600" />;
  };

  const inferBg = (portal: string) => {
    const v = portal.toLowerCase();
    if (v.includes('email')) return 'bg-indigo-50';
    return 'bg-emerald-50';
  };

  return (
    <div className="w-full flex flex-col gap-3">
      {/* Search + sort toolbar */}
      <div className="bg-white border border-[#E5E7EB] rounded-lg px-3 py-2 flex items-center gap-2">
        <div className="relative flex-1">
          <HiOutlineMagnifyingGlass className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#9CA3AF]" />
          <input
            type="text"
            placeholder="Search title, filename, source…"
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value);
              if (searchTimer.current) clearTimeout(searchTimer.current);
            }}
            className="w-full pl-8 pr-3 py-1.5 text-sm border border-[#E5E7EB] rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          />
        </div>
        <div className="flex items-center gap-1.5 shrink-0 relative">
          <span className="text-xs text-[#6B7280]">Sort:</span>
          <button
            onClick={() => setSortOpen((v) => !v)}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#374151] bg-white border border-[#D1D5DB] rounded-md hover:bg-[#F9FAFB]"
          >
            {sortDir === 'newest' ? 'Newest' : 'Oldest'}
            <HiOutlineChevronDown className="w-3 h-3" />
          </button>
          {sortOpen && (
            <div className="absolute right-0 top-full mt-1 w-24 bg-white border border-[#E5E7EB] rounded-md shadow-md z-10 overflow-hidden">
              {(['newest', 'oldest'] as SortDir[]).map((d) => (
                <button
                  key={d}
                  onClick={() => { setSortDir(d); setSortOpen(false); }}
                  className={`block w-full px-3 py-2 text-left text-xs hover:bg-[#F9FAFB] ${sortDir === d ? 'text-indigo-600 font-medium' : 'text-[#374151]'}`}
                >
                  {d === 'newest' ? 'Newest' : 'Oldest'}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Loading skeleton */}
      {loading && (
        <div className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="bg-white border border-[#E5E7EB] rounded-lg px-4 py-3 flex items-center gap-3 animate-pulse">
              <div className="w-9 h-9 rounded-md bg-[#F3F4F6]" />
              <div className="flex-1 flex flex-col gap-1.5">
                <div className="h-3.5 bg-[#F3F4F6] rounded w-1/3" />
                <div className="h-3 bg-[#F9FAFB] rounded w-1/4" />
              </div>
              <div className="w-24 h-6 rounded-md bg-[#F3F4F6]" />
            </div>
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="bg-white border border-red-200 rounded-lg px-5 py-6 text-center text-sm text-red-600">
          Couldn&apos;t load inbox: {error}
        </div>
      )}

      {!loading && !error && visibleRows.length === 0 && (
        <div className="bg-white border border-dashed border-[#D1D5DB] rounded-xl px-5 py-10 flex flex-col items-center gap-2 text-center">
          <HiOutlineDocumentText className="w-8 h-8 text-[#D1D5DB]" />
          <div className="text-sm font-semibold text-[#374151]">
            {rows.length === 0 ? 'Inbox is clear' : 'No items match your search'}
          </div>
          <div className="text-xs text-[#6B7280]">
            {rows.length === 0
              ? 'Approved docs flow into the Data Lake.'
              : 'Try a different keyword or clear the search.'}
          </div>
        </div>
      )}

      {/* Rows */}
      {!loading && !error && (
        <div className="space-y-2">
          {visibleRows.map((row) => (
            <div
              key={row.id}
              className={`bg-white border rounded-lg p-3 flex items-center gap-3 transition border-[#E5E7EB] hover:border-[#D1D5DB]`}
            >
              <div className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${inferBg(row.sourceLabel)}`}>
                {inferIcon(row.sourceLabel)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[#111827] truncate">{row.title}</span>
                  {row.filename && <span className="text-xs text-[#9CA3AF] truncate">· {row.filename}</span>}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5 text-xs text-[#6B7280]">
                  <span>{row.sourceLabel}</span>
                  {row.timeAgo && (
                    <>
                      <span className="text-[#D1D5DB]">·</span>
                      <span>{row.timeAgo}</span>
                    </>
                  )}
                </div>
              </div>
              <div className="shrink-0">
                <span className={`px-2 py-0.5 rounded text-[11px] font-medium ${STATUS_STYLE[row.status] ?? 'bg-[#F3F4F6] text-[#6B7280] border border-[#E5E7EB]'}`}>
                  {STATUS_LABEL[row.status] ?? row.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {!loading && !error && totalCount > 0 && (
        <div className="bg-white border border-[#E5E7EB] rounded-lg px-4 py-2.5 flex items-center justify-between">
          <span className="text-xs text-[#6B7280]">Showing {rangeStart}–{rangeEnd} of {totalCount}</span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => load(page - 1)}
              disabled={page === 1}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#374151] bg-white border border-[#D1D5DB] rounded-md hover:bg-[#F9FAFB] disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <HiOutlineChevronLeft className="w-3.5 h-3.5" />
              Previous
            </button>
            <span className="text-xs text-[#6B7280] px-2">Page {page} of {totalPages}</span>
            <button
              onClick={() => load(page + 1)}
              disabled={page >= totalPages}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#374151] bg-white border border-[#D1D5DB] rounded-md hover:bg-[#F9FAFB] disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Next
              <HiOutlineChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

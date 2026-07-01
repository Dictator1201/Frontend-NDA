'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { LuLayers, LuFileText, LuSearch, LuChevronRight, LuLock, LuHistory } from 'react-icons/lu';
import { InternalWorkingDetail } from './InternalWorkingDetailModal';

interface ListItem {
  document_id: string;
  doc_name: string;
  original_file_name: string | null;
  has_original: boolean;
  internal_working_document_id: string | null;
  finalized_at: string | null;
  finalized_by_id: string | null;
  version_count: number;
  latest_version_number: number | null;
  latest_file_name: string | null;
  latest_comment: string | null;
  latest_uploaded_by_id: string | null;
  latest_uploaded_at: string | null;
}

interface Props {
  facilityId: string;
}

function fmtDateTime(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export function InternalWorkingPanel({ facilityId }: Props) {
  const [items, setItems] = useState<ListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!facilityId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/irl/${facilityId}/internal-working`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setItems(json.response ?? []);
    } catch {
      setError('Failed to load documents.');
    } finally {
      setLoading(false);
    }
  }, [facilityId]);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    if (!search.trim()) return items;
    const q = search.toLowerCase();
    return items.filter(
      (d) =>
        d.doc_name?.toLowerCase().includes(q) ||
        d.original_file_name?.toLowerCase().includes(q) ||
        d.latest_file_name?.toLowerCase().includes(q),
    );
  }, [items, search]);

  const finalizedCount = useMemo(() => items.filter((d) => d.finalized_at).length, [items]);

  return (
    <div className="p-6">
      <div className="space-y-5">
        {/* Header */}
        <div className="bg-white rounded-2xl border border-[#E9E6DD] shadow-sm p-6">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#3B45A0] to-[#292F80] flex items-center justify-center text-white shrink-0">
              <LuLayers className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <h2 className="text-base font-bold text-[#0F0E0B]">Internal Working</h2>
              <p className="text-xs text-[#766F5D] mt-1 max-w-2xl">
                Deal-team working copies of approved IRL documents. The original approved upload stays intact and
                read-only — download it, edit offline, and upload revised versions here with a comment. Every version
                and download is tracked; Finalize permanently locks the history.
              </p>
            </div>
            <span className="text-[11px] font-semibold text-[#766F5D] bg-[#F5F3EE] px-2.5 py-1 rounded-full shrink-0">
              {finalizedCount}/{items.length} finalized
            </span>
          </div>

          {/* Search */}
          <div className="relative mt-4 max-w-md">
            <LuSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#A29D8E]" />
            <input
              type="text"
              placeholder="Search documents…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 h-9 text-sm rounded-lg border border-[#E9E6DD] bg-white text-[#1F1D17] placeholder:text-[#A29D8E] focus:outline-none focus:ring-2 focus:ring-[#EDEDF7] focus:border-[#ADAFD8] transition-colors"
            />
          </div>
        </div>

        {/* States */}
        {loading && (
          <div className="flex items-center justify-center h-40 text-[#A29D8E] text-sm">
            <div className="w-5 h-5 border-2 border-[#3B45A0] border-t-transparent rounded-full animate-spin mr-3" />
            Loading documents…
          </div>
        )}
        {error && !loading && (
          <div className="bg-white rounded-2xl border border-[#EEC9C5] px-5 py-6 text-center text-sm text-[#C0392B]">{error}</div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <div className="bg-white rounded-2xl border border-dashed border-[#D4CFC0] p-10 text-center">
            <LuFileText className="w-7 h-7 mx-auto mb-3 text-[#D4CFC0]" />
            <h3 className="text-sm font-semibold text-[#322F26]">
              {search ? 'No documents match your search' : 'No approved documents yet'}
            </h3>
            <p className="text-xs text-[#A29D8E] mt-1 max-w-sm mx-auto">
              {search
                ? 'Try a different search term.'
                : 'Once a document is approved in the Note IRL or CAM IRL, it appears here for the deal team to work on.'}
            </p>
          </div>
        )}

        {/* Document cards (expand inline on click) */}
        {!loading && !error && filtered.map((d) => {
          const finalized = !!d.finalized_at;
          const expanded = expandedId === d.document_id;
          return (
            <div
              key={d.document_id}
              className={`bg-white rounded-xl border shadow-sm overflow-hidden transition-colors ${expanded ? 'border-[#ADAFD8]' : 'border-[#E9E6DD] hover:border-[#ADAFD8]'}`}
            >
              {/* Header row — toggles expansion */}
              <button
                onClick={() => setExpandedId(expanded ? null : d.document_id)}
                className="w-full text-left p-3.5 hover:bg-[#FBFAF7] transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-md bg-[#EDEDF7] text-[#1F2468] flex items-center justify-center shrink-0">
                    <LuFileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-[#1F1D17] truncate">{d.doc_name}</p>
                      {finalized && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#1F2468] bg-[#EDEDF7] border border-[#D5D6EF] px-2 py-0.5 rounded-full shrink-0">
                          <LuLock className="w-2.5 h-2.5" /> Finalized
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#A29D8E] font-mono truncate">{d.original_file_name ?? 'original from IRL'}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[#1F2468] bg-[#EDEDF7] border border-[#D5D6EF] px-2 py-0.5 rounded-full shrink-0">
                    <LuHistory className="w-2.5 h-2.5" />
                    {d.version_count} version{d.version_count === 1 ? '' : 's'}
                  </span>
                  <LuChevronRight className={`w-4 h-4 text-[#A29D8E] shrink-0 transition-transform ${expanded ? 'rotate-90' : ''}`} />
                </div>

                {/* Latest version summary — only when collapsed */}
                {!expanded && (
                  <div className="mt-2.5 pl-11 text-[11px] min-w-0">
                    {d.latest_version_number ? (
                      <p className="text-[#766F5D] truncate">
                        <span className="font-bold text-[#1F2468]">v{d.latest_version_number}</span>
                        {' · '}{d.latest_file_name}
                        <span className="text-[#A29D8E]"> · {fmtDateTime(d.latest_uploaded_at)}</span>
                        {d.latest_comment ? <span className="text-[#A29D8E]"> — {d.latest_comment}</span> : null}
                      </p>
                    ) : (
                      <p className="text-[#A29D8E]">No revisions uploaded yet — click to add the first working version.</p>
                    )}
                  </div>
                )}
              </button>

              {/* Expanded inline detail */}
              {expanded && (
                <div className="border-t border-[#F5F3EE] bg-[#FBFAF7]/50 p-3.5">
                  <InternalWorkingDetail documentId={d.document_id} docName={d.doc_name} onChanged={load} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

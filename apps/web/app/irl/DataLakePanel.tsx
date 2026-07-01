'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  HiOutlineMagnifyingGlass,
  HiOutlineEye,
  HiOutlineArrowDownTray,
  HiOutlineDocumentText,
} from 'react-icons/hi2';
import { LuFileText, LuSheet, LuPresentation, LuFile } from 'react-icons/lu';

interface DataLakeDoc {
  id: string;
  lake_id: string;
  lake_name: string;
  doc_name: string;
  file_name: string | null;
  ss_uri: string;
  status: string;
  uploaded_at: string | null;
  created_at: string;
}

interface Props {
  facilityId: string;
}

function fileIcon(name: string) {
  const ext = (name || '').split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'pdf') return <LuFileText className="w-4 h-4 text-red-500 shrink-0" />;
  if (['xls', 'xlsx', 'csv'].includes(ext)) return <LuSheet className="w-4 h-4 text-green-600 shrink-0" />;
  if (['ppt', 'pptx'].includes(ext)) return <LuPresentation className="w-4 h-4 text-orange-500 shrink-0" />;
  if (['doc', 'docx'].includes(ext)) return <LuFileText className="w-4 h-4 text-blue-500 shrink-0" />;
  return <LuFile className="w-4 h-4 text-[#9CA3AF] shrink-0" />;
}

function fmtDate(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

const STATUS_COUNTS_INIT = { all: 0, pending: 0, uploaded: 0, approved: 0 };
type StatusFilter = 'all' | 'pending' | 'uploaded' | 'approved';

export function DataLakePanel({ facilityId }: Props) {
  const [docs, setDocs] = useState<DataLakeDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [downloading, setDownloading] = useState<string | null>(null);

  useEffect(() => {
    if (!facilityId) return;
    setLoading(true);
    setError(null);
    fetch(`/api/irl/${facilityId}/data-lake`)
      .then((r) => r.json())
      .then((data) => { setDocs(data?.response ?? []); })
      .catch(() => setError('Failed to load documents.'))
      .finally(() => setLoading(false));
  }, [facilityId]);

  const statusCounts = useMemo(() => {
    const out = { ...STATUS_COUNTS_INIT, all: docs.length };
    for (const d of docs) {
      if (d.status in out) (out as Record<string, number>)[d.status] = ((out as Record<string, number>)[d.status] ?? 0) + 1;
    }
    return out;
  }, [docs]);

  const filtered = useMemo(() => {
    let list = docs;
    if (statusFilter !== 'all') list = list.filter((d) => d.status === statusFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (d) => d.file_name?.toLowerCase().includes(q) || d.doc_name?.toLowerCase().includes(q) || d.lake_name?.toLowerCase().includes(q),
      );
    }
    return list;
  }, [docs, search, statusFilter]);

  const viewDoc = async (doc: DataLakeDoc) => {
    try {
      const res = await fetch(`/api/irl/documents/${doc.id}/signed-url`);
      if (!res.ok) return;
      const data = await res.json();
      const url = data?.response?.url;
      if (url) window.open(url, '_blank');
    } catch { /* ignore */ }
  };

  const downloadDoc = async (doc: DataLakeDoc) => {
    setDownloading(doc.id);
    try {
      const res = await fetch(`/api/irl/documents/${doc.id}/signed-url`);
      if (!res.ok) return;
      const data = await res.json();
      const url = data?.response?.url;
      if (!url) return;
      // Fetch as blob so the browser is forced to download instead of preview
      const fileRes = await fetch(url);
      const blob = await fileRes.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = doc.file_name ?? doc.doc_name;
      a.click();
      URL.revokeObjectURL(objectUrl);
    } catch { /* ignore */ } finally {
      setDownloading(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48 text-[#9CA3AF] text-sm">
        <div className="w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mr-3" />
        Loading documents…
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-48 text-red-500 text-sm">{error}</div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Search + filter rail */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#9CA3AF]" />
          <input
            type="text"
            placeholder="Search documents…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 h-9 text-sm rounded-md bg-white text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none transition-colors"
            style={{ border: '1px solid rgba(15,23,42,0.10)' }}
            onFocus={(e) => { (e.currentTarget as HTMLInputElement).style.borderColor = 'rgba(11,14,22,0.45)'; }}
            onBlur={(e) => { (e.currentTarget as HTMLInputElement).style.borderColor = 'rgba(15,23,42,0.10)'; }}
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {([
            { key: 'all',      label: 'All',      count: statusCounts.all },
            { key: 'uploaded', label: 'Uploaded',  count: statusCounts.uploaded },
            { key: 'approved', label: 'Approved',  count: statusCounts.approved },
            { key: 'pending',  label: 'Pending',   count: statusCounts.pending },
          ] as { key: StatusFilter; label: string; count: number }[]).map(({ key, label, count }) => {
            const active = statusFilter === key;
            return (
              <button
                key={key}
                onClick={() => setStatusFilter(key)}
                className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-semibold transition-colors"
                style={
                  active
                    ? { background: '#0B0E16', color: '#fff', border: '1px solid #0B0E16' }
                    : { background: '#fff', color: '#1C2028', border: '1px solid rgba(15,23,42,0.10)' }
                }
              >
                {label}
                <span
                  className="font-mono font-bold text-[10px]"
                  style={{ color: active ? 'rgba(255,255,255,0.65)' : 'rgba(15,23,42,0.45)' }}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <span className="ml-auto text-xs text-[#9CA3AF] font-mono">
          {filtered.length} of {docs.length} documents
        </span>
      </div>

      {/* Empty state */}
      {filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center h-48 text-[#9CA3AF] text-sm gap-2">
          <HiOutlineDocumentText className="w-10 h-10 opacity-30" />
          <p>{search ? 'No documents match your search.' : 'No uploaded documents yet.'}</p>
        </div>
      )}

      {/* Table */}
      {filtered.length > 0 && (
        <div className="rounded-lg bg-white overflow-hidden" style={{ border: '1px solid rgba(15,23,42,0.08)' }}>
          {/* Header */}
          <div
            className="grid grid-cols-[2fr_180px_auto] gap-4 px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#9CA3AF]"
            style={{ background: 'rgba(15,23,42,0.025)', borderBottom: '1px solid rgba(15,23,42,0.08)' }}
          >
            <span>Document</span>
            <span>Checklist · Uploaded</span>
            <span className="text-right">Actions</span>
          </div>

          {/* Rows */}
          <ul className="divide-y" style={{ borderColor: 'rgba(15,23,42,0.06)' }}>
            {filtered.map((doc) => (
              <li
                key={doc.id}
                className="grid grid-cols-[2fr_180px_auto] gap-4 items-center px-4 py-3 hover:bg-[#F9FAFB] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-md bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                    {fileIcon(doc.file_name ?? '')}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#111827] truncate" title={doc.file_name ?? doc.doc_name}>
                      {doc.file_name ?? doc.doc_name}
                    </p>
                    <p className="text-[11px] text-[#9CA3AF] font-mono truncate">{doc.doc_name}</p>
                  </div>
                </div>
                <div className="text-xs text-[#374151]">
                  <span className="font-medium">{doc.lake_name}</span>
                  {doc.uploaded_at && (
                    <span className="text-[#9CA3AF] ml-1">· {fmtDate(doc.uploaded_at)}</span>
                  )}
                </div>
                <div className="flex items-center justify-end gap-1">
                  <button
                    onClick={() => viewDoc(doc)}
                    title="Preview"
                    className="p-1.5 rounded-md text-[#374151] hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                  >
                    <HiOutlineEye className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => downloadDoc(doc)}
                    disabled={downloading === doc.id}
                    title="Download"
                    className="p-1.5 rounded-md text-[#374151] hover:text-indigo-600 hover:bg-indigo-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <HiOutlineArrowDownTray className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

    </div>
  );
}

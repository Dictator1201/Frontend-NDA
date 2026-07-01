'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { HiOutlineMagnifyingGlass, HiOutlineXCircle, HiOutlineBuildingOffice2 } from 'react-icons/hi2';

export interface Company { id: string; name: string }

interface Props {
  value: Company | null;
  onChange: (c: Company | null) => void;
  placeholder?: string;
  error?: boolean;
  /** Override search endpoint. Must return {response:{data:[{id,name}]}}. Defaults to /api/portfolio */
  endpoint?: string;
}

const inputCls = (err?: boolean) =>
  `w-full px-3 py-2 text-[13px] rounded-lg border bg-white focus:outline-none focus:ring-1 placeholder:text-[#B0AEC8] ${
    err
      ? 'border-[#C0392B] focus:border-[#C0392B] focus:ring-[#C0392B]/20'
      : 'border-[#E3E2F0] focus:border-[#4F46E5] focus:ring-[#4F46E5]/20'
  }`;

export function CompanySearch({ value, onChange, placeholder = 'Search and select company…', error, endpoint = '/api/portfolio' }: Props) {
  const [query, setQuery]       = useState('');
  const [results, setResults]   = useState<Company[]>([]);
  const [open, setOpen]         = useState(false);
  const [loading, setLoading]   = useState(false);
  const ref                     = useRef<HTMLDivElement>(null);
  const debounce                = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Close on outside click
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const search = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: '1', pageSize: '20' });
      if (q.trim()) qs.set('search', q.trim());
      const res = await fetch(`${endpoint}?${qs}`);
      if (!res.ok) return;
      const j = await res.json();
      setResults((j.response?.data ?? j.response?.results ?? []).map((c: { id: string; name: string }) => ({ id: c.id, name: c.name })));
    } catch { /* noop */ } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    if (!open) return;
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(() => search(query), 250);
    return () => { if (debounce.current) clearTimeout(debounce.current); };
  }, [query, open, search]);

  function select(c: Company) {
    onChange(c);
    setOpen(false);
    setQuery('');
  }

  function clear(e: React.MouseEvent) {
    e.stopPropagation();
    onChange(null);
    setQuery('');
  }

  return (
    <div className="relative" ref={ref}>
      {/* Trigger / selected display */}
      <div
        onClick={() => { setOpen(true); if (!open) search(query); }}
        className={inputCls(error) + ' flex items-center gap-2 cursor-text'}
        style={open ? { borderColor: '#4F46E5', boxShadow: '0 0 0 3px rgba(79,70,229,0.1)' } : {}}
      >
        <HiOutlineMagnifyingGlass className="w-4 h-4 shrink-0" style={{ color: '#9A9DB5' }} />
        {value && !open ? (
          <>
            <span className="flex-1 truncate text-[13px]" style={{ color: '#14234B' }}>{value.name}</span>
            <button onClick={clear} className="shrink-0 hover:text-[#C0392B] transition-colors" style={{ color: '#B0AEC8' }}>
              <HiOutlineXCircle className="w-4 h-4" />
            </button>
          </>
        ) : (
          <input
            autoFocus={open}
            className="flex-1 bg-transparent outline-none text-[13px] placeholder:text-[#B0AEC8]"
            style={{ color: '#14234B' }}
            placeholder={value ? value.name : placeholder}
            value={query}
            onChange={e => setQuery(e.target.value)}
            onFocus={() => { setOpen(true); search(query); }}
          />
        )}
      </div>

      {/* Dropdown */}
      {open && (
        <div
          className="absolute top-full left-0 right-0 z-30 mt-1 rounded-xl bg-white shadow-xl overflow-hidden"
          style={{ border: '1px solid #E3E2F0', maxHeight: 240, overflowY: 'auto' }}
        >
          {loading && (
            <p className="px-4 py-3 text-[12px]" style={{ color: '#9A9DB5' }}>Searching…</p>
          )}
          {!loading && results.length === 0 && (
            <p className="px-4 py-4 text-[13px] text-center" style={{ color: '#B0AEC8' }}>No companies found</p>
          )}
          {!loading && results.map(c => (
            <button
              key={c.id}
              onClick={() => select(c)}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-[#F4F4FB] transition-colors"
              style={{ borderBottom: '1px solid #F0EFF8' }}
            >
              <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: '#EEF2FF' }}>
                <HiOutlineBuildingOffice2 className="w-3.5 h-3.5" style={{ color: '#4F46E5' }} />
              </div>
              <span className="text-[13px] font-medium truncate" style={{ color: '#14234B' }}>{c.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

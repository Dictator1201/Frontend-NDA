'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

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

function safeHref(url: string | null): string | null {
  if (!url) return null;
  try {
    const { protocol } = new URL(url);
    return protocol === 'http:' || protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

export default function PortfolioPage() {
  const router = useRouter();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);
  const [nextPageExist, setNextPageExist] = useState(false);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      fetchCompanies(1);
    }, 500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText]);

  async function fetchCompanies(pageNum: number = 1) {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({ page: String(pageNum), search: searchText });
      const res = await fetch(`/api/portfolio?${params}`);
      if (!res.ok) throw new Error('failed');
      const json = await res.json();
      const data = json.response ?? { results: [], count: 0, next: false };
      setTotal(data.count ?? 0);
      setNextPageExist(!!data.next);
      setCompanies((prev) => pageNum === 1 ? data.results ?? [] : [...prev, ...(data.results ?? [])]);
    } catch {
      if (pageNum === 1) setCompanies([]);
    } finally {
      setIsLoading(false);
    }
  }

  const handleLoadMore = () => {
    const next = page + 1;
    setPage(next);
    fetchCompanies(next);
  };

  const TABLE_COLS = ['Company', 'Stage', 'Sector', 'Geography', 'Founded'];

  return (
    <div className="flex flex-col w-full h-full overflow-hidden">

      {/* ── Page header ─────────────────────────────────────────────── */}
      <header
        className="flex flex-col md:flex-row justify-between items-start md:items-center pb-5 gap-4 shrink-0"
        style={{ borderBottom: '1px solid #E9E6DD' }}
      >
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3">
            <h1
              className="text-2xl font-bold tracking-tight"
              style={{ color: '#14234B', fontFeatureSettings: '"cv05" 1, "kern" 1' }}
            >
              Investment Portfolio
            </h1>
            {isLoading ? (
              <div className="h-5 w-24 rounded-full bg-canvas-200 animate-pulse" />
            ) : (
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
                style={{
                  background: 'rgba(41,47,128,0.06)',
                  color: '#292F80',
                  border: '1px solid rgba(41,47,128,0.10)',
                }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ background: '#C8A53A' }}
                />
                {total} {total === 1 ? 'company' : 'companies'}
              </span>
            )}
          </div>
          <p className="text-[13px] font-medium" style={{ color: '#A29D8E' }}>
            Manage and monitor your investment portfolio
          </p>
        </div>

        {/* Search */}
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white transition-all duration-200 w-full md:w-[280px] focus-within:ring-2"
          style={{
            border: '1px solid #E9E6DD',
            boxShadow: '0 1px 2px rgba(15,23,42,0.04)',
          }}
          onFocus={(e) => (e.currentTarget.style.borderColor = 'rgba(41,47,128,0.30)')}
          onBlur={(e) => (e.currentTarget.style.borderColor = '#E9E6DD')}
        >
          <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"
            style={{ color: '#A29D8E' }}>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            value={searchText}
            onChange={(e) => { setSearchText(e.target.value); setPage(1); }}
            placeholder="Search companies…"
            className="flex-1 bg-transparent border-none outline-none text-sm font-medium placeholder:font-normal"
            style={{ color: '#14234B' }}
          />
          {searchText && (
            <button
              onClick={() => setSearchText('')}
              className="shrink-0 transition-opacity hover:opacity-60"
              style={{ color: '#A29D8E' }}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </header>

      {/* ── Table card ──────────────────────────────────────────────── */}
      <div className="flex-1 pt-5 min-h-0 flex flex-col">
        <div
          className="flex-1 overflow-hidden rounded-xl min-h-0"
          style={{
            background: '#FFFFFF',
            border: '1px solid #E9E6DD',
            boxShadow: '0 1px 2px rgba(15,23,42,0.04), 0 1px 3px rgba(15,23,42,0.06)',
          }}
        >
          {isLoading && companies.length === 0 ? (
            /* Shimmer skeleton */
            <div>
              <div
                className="h-10 flex items-center gap-8 px-5"
                style={{ background: '#FBFAF7', borderBottom: '1px solid #E9E6DD' }}
              >
                {[100, 60, 110, 90, 60].map((w, i) => (
                  <div key={i} className="h-2.5 rounded bg-canvas-200 animate-pulse" style={{ width: w }} />
                ))}
              </div>
              {Array.from({ length: 9 }).map((_, i) => (
                <div
                  key={i}
                  className="h-[56px] flex items-center gap-4 px-5 animate-pulse"
                  style={{ borderBottom: '1px solid #F5F3EE' }}
                >
                  <div className="w-8 h-8 rounded-lg bg-canvas-200 shrink-0" />
                  <div className="flex flex-col gap-1.5">
                    <div className="h-3 rounded bg-canvas-200" style={{ width: 80 + (i % 4) * 24 }} />
                    <div className="h-2.5 rounded bg-canvas-100" style={{ width: 55 }} />
                  </div>
                  {[64, 96, 72, 48].map((w, j) => (
                    <div key={j} className="h-2.5 rounded bg-canvas-100 ml-6" style={{ width: w }} />
                  ))}
                </div>
              ))}
            </div>
          ) : companies.length === 0 ? (
            /* Empty state */
            <div className="flex flex-col items-center justify-center h-64 gap-3">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center"
                style={{ background: '#F5F3EE' }}
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"
                  style={{ color: '#D4CFC0' }}>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                    d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              </div>
              <p className="text-sm font-semibold" style={{ color: '#766F5D' }}>No companies found</p>
              {searchText && (
                <p className="text-xs" style={{ color: '#A29D8E' }}>Try adjusting your search</p>
              )}
            </div>
          ) : (
            /* Table */
            <div className="overflow-auto h-full">
              <table className="w-full text-left">
                <thead>
                  <tr style={{ background: '#FBFAF7', borderBottom: '1px solid #E9E6DD' }}>
                    {TABLE_COLS.map((col) => (
                      <th
                        key={col}
                        className="px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] whitespace-nowrap"
                        style={{ color: '#A29D8E' }}
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {companies.map((co, i) => (
                    <tr
                      key={co.id}
                      className="cursor-pointer transition-colors duration-100"
                      style={{ borderBottom: i < companies.length - 1 ? '1px solid #F5F3EE' : 'none' }}
                      onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = '#FBFAF7')}
                      onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = 'transparent')}
                      onClick={() => router.push(`/dashboard/portfolio/${co.id}`)}
                    >
                      {/* Company */}
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold shrink-0"
                            style={{
                              background: 'linear-gradient(135deg, #1F2468 0%, #3B45A0 100%)',
                              boxShadow: '0 1px 4px rgba(41,47,128,0.25)',
                            }}
                          >
                            {co.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-semibold" style={{ color: '#14234B' }}>{co.name}</p>
                            {co.website && (
                              <a
                                href={safeHref(co.website)!}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[11px] hover:underline leading-tight"
                                style={{ color: '#5C62B0' }}
                                onClick={(e) => e.stopPropagation()}
                              >
                                {co.website!.replace(/^https?:\/\//, '')}
                              </a>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Stage */}
                      <td className="px-5 py-3.5">
                        {co.stage ? (
                          <span
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium border"
                            style={{
                              background: 'rgba(41,47,128,0.04)',
                              color: '#292F80',
                              borderColor: 'rgba(41,47,128,0.12)',
                            }}
                          >
                            {co.stage}
                          </span>
                        ) : (
                          <span style={{ color: '#D4CFC0' }}>—</span>
                        )}
                      </td>

                      {/* Sector */}
                      <td className="px-5 py-3.5 text-[13px]" style={{ color: '#4F4A3D' }}>
                        {co.sector ?? <span style={{ color: '#D4CFC0' }}>—</span>}
                      </td>

                      {/* Geography */}
                      <td className="px-5 py-3.5 text-[13px]" style={{ color: '#4F4A3D' }}>
                        {co.geography ?? <span style={{ color: '#D4CFC0' }}>—</span>}
                      </td>

                      {/* Founded */}
                      <td className="px-5 py-3.5 text-[13px] font-mono tabular-nums" style={{ color: '#766F5D' }}>
                        {co.founded_year ?? <span style={{ color: '#D4CFC0' }}>—</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {nextPageExist && (
                <div
                  className="flex justify-center py-3.5"
                  style={{ borderTop: '1px solid #F5F3EE' }}
                >
                  <button
                    onClick={handleLoadMore}
                    disabled={isLoading}
                    className="px-5 py-1.5 rounded-lg text-[13px] font-medium transition-colors disabled:opacity-40"
                    style={{ color: '#292F80' }}
                    onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = 'rgba(41,47,128,0.05)')}
                    onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = 'transparent')}
                  >
                    {isLoading ? 'Loading…' : 'Load more'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

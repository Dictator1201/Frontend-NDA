'use client';

import { useSession } from '@arth/hooks';

const SECTION_META: Record<string, { label: string; description: string; icon: React.ReactNode }> = {
  'pulse/called': {
    label: 'Investments',
    description: 'Track active investment deal flow, term sheets, and due diligence.',
    icon: (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
          d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
      </svg>
    ),
  },
  'pulse/workable': {
    label: 'Fundraise',
    description: 'Manage fundraising pipelines, LP relationships, and capital allocation.',
    icon: (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
          d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
  'pulse/fundraise': {
    label: 'Fundraise',
    description: 'Manage fundraising pipelines, LP relationships, and capital allocation.',
    icon: (
      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
          d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
};

export default function PipelinePage() {
  const { session } = useSession();

  // Pull pulse children directly from the session module tree (already user-filtered)
  const pulseModule = session?.modules?.find((m) => m.code === 'pulse');
  const pulseChildren = pulseModule?.children ?? [];

  // Dedupe by label in case both workable and fundraise codes are present
  const seen = new Set<string>();
  const visibleSections = pulseChildren
    .filter((c) => SECTION_META[c.code])
    .filter((c) => {
      const label = SECTION_META[c.code].label;
      if (seen.has(label)) return false;
      seen.add(label);
      return true;
    })
    .map((c) => ({ code: c.code, ...SECTION_META[c.code] }));

  const loading = session === undefined;

  return (
    <div className="flex flex-col w-full h-full">
      <header
        className="pb-5 shrink-0"
        style={{ borderBottom: '1px solid #E9E6DD' }}
      >
        <div className="flex flex-col gap-1">
          <h1
            className="text-2xl font-bold tracking-tight"
            style={{ color: '#14234B', fontFeatureSettings: '"cv05" 1, "kern" 1' }}
          >
            Pipeline
          </h1>
          <p className="text-[13px] font-medium" style={{ color: '#A29D8E' }}>
            Track and manage your deal flow
          </p>
        </div>
      </header>

      <div className="flex-1 pt-8">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="rounded-2xl animate-pulse"
                style={{ height: 160, background: '#F5F3EE' }}
              />
            ))}
          </div>
        ) : visibleSections.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 gap-3">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center"
              style={{ background: '#F5F3EE' }}
            >
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"
                style={{ color: '#D4CFC0' }}>
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                  d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <p className="text-sm font-semibold" style={{ color: '#766F5D' }}>No pipeline modules enabled</p>
            <p className="text-xs text-center max-w-xs" style={{ color: '#A29D8E' }}>
              Contact your administrator to enable Investments or Fundraise modules.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl">
            {visibleSections.map((section) => (
              <div
                key={section.code}
                className="rounded-2xl p-6 flex flex-col gap-4 cursor-default"
                style={{
                  background: '#FFFFFF',
                  border: '1px solid #E9E6DD',
                  boxShadow: '0 1px 3px rgba(15,23,42,0.06)',
                }}
              >
                <div className="flex items-start gap-4">
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      background: 'linear-gradient(135deg, rgba(41,47,128,0.08) 0%, rgba(59,69,160,0.12) 100%)',
                      color: '#292F80',
                    }}
                  >
                    {section.icon}
                  </div>
                  <div className="flex flex-col gap-1 pt-0.5">
                    <p className="text-[15px] font-semibold" style={{ color: '#14234B' }}>
                      {section.label}
                    </p>
                    <p className="text-[12px] leading-relaxed" style={{ color: '#A29D8E' }}>
                      {section.description}
                    </p>
                  </div>
                </div>
                <div
                  className="mt-auto pt-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em]"
                  style={{
                    borderTop: '1px solid #F5F3EE',
                    color: '#C8A53A',
                  }}
                >
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5}
                      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Coming soon
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

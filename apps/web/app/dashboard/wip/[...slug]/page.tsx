// Catch-all placeholder for modules that don't have a frontend page yet.
// Reached via /dashboard/wip/<module-code>

const DISPLAY_NAMES: Record<string, string> = {
  erp:                   'ERP',
  'erp/irl':             'IRL',
  'erp/approval-workflow': 'Approval Workflow',
  'erp/deal-note':       'Deal Note',
  'erp/ic':              'IC',
  tft:                   'TFT Tracker',
  notes:                 'Note Builder',
  verifications:         'Verifications',
  workflow:              'Workflow Admin',
};

export default function WipPage({ params }: { params: { slug: string[] } }) {
  const code  = params.slug.join('/');
  const label = DISPLAY_NAMES[code] ?? code;

  return (
    <div className="flex flex-col w-full h-full">
      <header className="pb-5 shrink-0" style={{ borderBottom: '1px solid #E9E6DD' }}>
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3">
            <h1
              className="text-2xl font-bold tracking-tight"
              style={{ color: '#14234B', fontFeatureSettings: '"cv05" 1, "kern" 1' }}
            >
              {label}
            </h1>
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-[0.08em]"
              style={{ background: 'rgba(200,165,58,0.1)', color: '#C8A53A', border: '1px solid rgba(200,165,58,0.2)' }}
            >
              Dev in Progress
            </span>
          </div>
          <p className="text-[13px] font-medium" style={{ color: '#A29D8E' }}>
            This module is currently under development
          </p>
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center">
        <div className="text-center space-y-4 max-w-sm">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto"
            style={{ background: 'rgba(200,165,58,0.08)', border: '1px solid rgba(200,165,58,0.15)' }}
          >
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"
              style={{ color: '#C8A53A' }}>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <div className="space-y-1.5">
            <p className="text-[15px] font-semibold" style={{ color: '#14234B' }}>
              {label} is on the way
            </p>
            <p className="text-[13px] leading-relaxed" style={{ color: '#A29D8E' }}>
              The engineering team is actively building this module.
              Check back soon for updates.
            </p>
          </div>
          <div
            className="inline-flex items-center gap-1.5 text-[11px] font-mono px-3 py-1.5 rounded-lg"
            style={{ background: '#F5F3EE', color: '#766F5D' }}
          >
            <span style={{ color: '#C8A53A' }}>◆</span>
            module: {code}
          </div>
        </div>
      </div>
    </div>
  );
}

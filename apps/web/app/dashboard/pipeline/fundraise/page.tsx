export default function FundraisePage() {
  return (
    <div className="flex flex-col w-full h-full">
      <header className="pb-5 shrink-0" style={{ borderBottom: '1px solid #E9E6DD' }}>
        <div className="flex flex-col gap-1">
          <h1
            className="text-2xl font-bold tracking-tight"
            style={{ color: '#14234B', fontFeatureSettings: '"cv05" 1, "kern" 1' }}
          >
            Fundraise
          </h1>
          <p className="text-[13px] font-medium" style={{ color: '#A29D8E' }}>
            Manage fundraising pipelines, LP relationships, and capital allocation
          </p>
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center">
        <div className="text-center space-y-3">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto"
            style={{ background: 'rgba(41,47,128,0.05)' }}
          >
            <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"
              style={{ color: 'rgba(41,47,128,0.25)' }}>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <p className="text-sm font-semibold" style={{ color: '#14234B' }}>Coming Soon</p>
          <p className="text-xs max-w-xs" style={{ color: '#A29D8E' }}>
            Fundraise pipeline management is under development.
          </p>
        </div>
      </div>
    </div>
  );
}

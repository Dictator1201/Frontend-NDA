export default function InvestmentsPage() {
  return (
    <div className="flex flex-col w-full h-full">
      <header className="pb-5 shrink-0" style={{ borderBottom: '1px solid #E9E6DD' }}>
        <div className="flex flex-col gap-1">
          <h1
            className="text-2xl font-bold tracking-tight"
            style={{ color: '#14234B', fontFeatureSettings: '"cv05" 1, "kern" 1' }}
          >
            Investments
          </h1>
          <p className="text-[13px] font-medium" style={{ color: '#A29D8E' }}>
            Track active deal flow, term sheets, and due diligence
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
                d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
          </div>
          <p className="text-sm font-semibold" style={{ color: '#14234B' }}>Coming Soon</p>
          <p className="text-xs max-w-xs" style={{ color: '#A29D8E' }}>
            Investment deal flow tracking is under development.
          </p>
        </div>
      </div>
    </div>
  );
}

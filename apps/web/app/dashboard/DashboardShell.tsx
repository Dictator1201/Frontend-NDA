'use client';

import { useState } from 'react';
import Sidebar from '@/components/sidebar';

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [isHovered, setIsHovered] = useState(false);

  const sidebarVisible = isExpanded || isHovered;

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: '#F8F9FB' }}>
      <div
        className="relative flex-shrink-0 transition-all duration-300 ease-in-out overflow-hidden"
        style={{
          width: sidebarVisible ? '220px' : '60px',
          background: 'linear-gradient(180deg, #070D1F 0%, #0D1433 100%)',
          borderRight: '1px solid rgba(255,255,255,0.04)',
        }}
        onMouseEnter={() => !isExpanded && setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <div style={{ width: '220px' }}>
          <Sidebar
            isExpanded={sidebarVisible}
            onToggle={() => {
              setIsExpanded((e) => !e);
              setIsHovered(false);
            }}
          />
        </div>
      </div>

      <main className="flex-1 overflow-hidden flex flex-col min-w-0">
        <div className="flex-1 overflow-auto p-6 h-full">
          {children}
        </div>
      </main>
    </div>
  );
}

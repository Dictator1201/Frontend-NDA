// Fire-and-forget frontend event logger.
// Uses sendBeacon so logs ship even when the user navigates away mid-action.
// Falls back to fetch({ keepalive: true }) in environments without sendBeacon.

const ENDPOINT = '/api/log';

export type FrontendLogLevel = 'info' | 'warn' | 'error';

export interface FrontendLogEvent {
  action: string;
  level?: FrontendLogLevel;
  userId?: string;
  tenantId?: string;
  page?: string;
  [key: string]: unknown;
}

export function logEvent(event: FrontendLogEvent): void {
  if (typeof window === 'undefined') return; // SSR guard

  const payload: FrontendLogEvent = {
    level: 'info',
    page:  window.location.pathname,
    ...event,
  };

  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon(ENDPOINT, new Blob([JSON.stringify(payload)], { type: 'application/json' }));
    } else {
      fetch(ENDPOINT, {
        method:    'POST',
        headers:   { 'Content-Type': 'application/json' },
        body:      JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    // Never let logging errors break the UI
  }
}

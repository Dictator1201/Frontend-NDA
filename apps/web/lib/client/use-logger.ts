'use client';

import { useSession } from '@arth/hooks';
import { logEvent } from './logger';

// Returns a stable log function pre-bound with the current user's session context.
// Use in 'use client' components that have a SessionProvider ancestor.
export function useLogger(context?: Record<string, unknown>) {
  const { session } = useSession();

  return (action: string, extra?: Record<string, unknown>) => {
    logEvent({
      action,
      userId:   session?.userId,
      tenantId: session?.tenantId,
      ...context,
      ...extra,
    });
  };
}

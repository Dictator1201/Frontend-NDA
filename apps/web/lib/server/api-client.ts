// Server-only BFF client. Calls the backend (apps/api) through the API Gateway so the
// Lambda authorizer validates the session and injects identity. Forwards the user's
// auth cookies from the incoming request (and the CSRF token on state-changing calls).
// NEVER import this from a client component.
import { cookies } from 'next/headers';
import { env } from './env';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: string,
  ) {
    super(`api ${status}`);
    this.name = 'ApiError';
  }
}

function forwardAuth(
  method: string,
  identity?: { tenantId: string; userId: string },
): Record<string, string> {
  const jar = cookies();
  const access = jar.get('access_token')?.value;
  const csrf = jar.get('csrf_token')?.value;
  const headers: Record<string, string> = {};

  const cookie = [
    access ? `access_token=${access}` : null,
    csrf ? `csrf_token=${csrf}` : null,
  ]
    .filter(Boolean)
    .join('; ');
  if (cookie) headers.cookie = cookie;

  if (csrf && method !== 'GET' && method !== 'HEAD') headers['x-csrf-token'] = csrf;

  // Inject server-verified identity (replicates Lambda Authorizer for local dev).
  if (identity) {
    headers['x-tenant-id'] = identity.tenantId;
    headers['x-user-id']   = identity.userId;
  }
  return headers;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  identity?: { tenantId: string; userId: string },
): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const res = await fetch(`${env.API_BASE_URL}${path}`, {
    ...init,
    method,
    headers: {
      'content-type': 'application/json',
      ...forwardAuth(method, identity),
      ...(init.headers as Record<string, string> | undefined),
    },
    cache: 'no-store',
  });
  if (!res.ok) throw new ApiError(res.status, await res.text().catch(() => ''));
  return (await res.json()) as T;
}

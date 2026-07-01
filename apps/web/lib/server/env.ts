// Server-only BFF config.
// API_BASE_URL is the backend the BFF calls. In deployed envs this is the API Gateway
// endpoint, so the Lambda authorizer validates the session token and injects the
// X-User-Id / X-Tenant-Id identity headers for apps/api; locally it's the api service
// directly. Set via the ECS task env (arth-infra/staging/web.tf).
export const env = {
  API_BASE_URL: process.env.API_BASE_URL ?? 'http://localhost:8080',
  // Direct UAM service URL — used by Route Handlers that proxy auth/user endpoints.
  UAM_BASE_URL: process.env.UAM_BASE_URL ?? 'http://localhost:8000',
  // Shared secret sent on BFF→api portal proxy calls so the api trusts the forwarded
  // CloudFront viewer IP. Same secret on the api (arth-infra secrets.tf). Unset locally.
  INTERNAL_PROXY_TOKEN: process.env.INTERNAL_PROXY_TOKEN ?? '',
} as const;

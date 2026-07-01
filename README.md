# Frontend-NDA — Arth NDA Prototype

A **login-free, mock-data prototype** of the Arth web app (frontend only), used for
demos on Vercel: **https://arth-stride-nda.vercel.app**

> Prototype, not production. Authentication is disabled and all data is mocked —
> do not point it at real backends or real credentials.

## What's here

A pnpm/Turbo monorepo containing only the frontend:

- `apps/web` — the Next.js 14 app (the UI)
- `packages/hooks`, `packages/shared` — workspace packages the UI depends on

There is **no backend** in this repo (the real `apps/api` lives in the upstream `arth` monorepo).

## Demo modifications

| Area | Change |
|------|--------|
| `apps/web/middleware.ts` | Auth gate disabled — every route reachable without signing in. |
| `apps/web/lib/server/session.ts` | `getServerSession()` returns a static demo admin session. |
| `apps/web/app/api/portfolio/*` | Deterministic **mock companies** (`lib/server/mock-portfolio.ts`). |
| `apps/web/app/api/nda/[...slug]` | Deterministic **mock NDAs**, templates, enums (`lib/server/mock-nda.ts`). |
| `apps/web/app/dashboard/nda/edit-resend` | Two-column layout: **editable document preview** (left) + details form (right). |

Anything not explicitly mocked shows empty states (no live backend).

## Run locally

```bash
corepack enable
pnpm install
pnpm --filter @arth/web dev   # http://localhost:3000
```

## Deploy (Vercel)

- Framework preset: **Next.js**
- Root directory: **`apps/web`**
- Install command: **`corepack enable && pnpm install --no-frozen-lockfile`**

```bash
vercel deploy --prod
```

# Next.js (standalone) web + BFF tier. Built from the MONOREPO ROOT (context = repo
# root) so the @arth/shared workspace dep resolves. Runs as a Node server on :3000.
FROM node:22-slim AS builder
RUN corepack enable
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile=false \
 && pnpm --filter @arth/shared build \
 && pnpm --filter @arth/web build

FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0
# Next 'standalone' output (monorepo layout): apps/web/server.js + traced node_modules,
# with the static assets and public/ copied to the paths the server expects.
COPY --from=builder /app/apps/web/.next/standalone ./
COPY --from=builder /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder /app/apps/web/public ./apps/web/public
RUN useradd --system --uid 1001 web && chown -R web /app
USER web
EXPOSE 3000
CMD ["node", "apps/web/server.js"]

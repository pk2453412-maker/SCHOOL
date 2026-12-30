# syntax=docker/dockerfile:1.7
FROM node:24-bookworm-slim AS base

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@10.28.0 --activate

FROM base AS builder
WORKDIR /app

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml tsconfig.base.json ./
COPY apps/web/package.json ./apps/web/
COPY apps/worker/package.json ./apps/worker/
COPY packages/ ./packages/
COPY infrastructure/domain-agent/package.json ./infrastructure/domain-agent/

RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter @arclivo/web...

COPY apps/web ./apps/web

RUN pnpm --filter @arclivo/database generate
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
ARG NEXT_PUBLIC_SUPPORT_SCREENSHOTS=off
RUN NODE_OPTIONS="--max-old-space-size=8192" pnpm --filter @arclivo/web build

FROM node:24-bookworm-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN groupadd --system --gid 1001 arclivo && \
    useradd --system --uid 1001 --gid 1001 arclivo && \
    mkdir -p /srv/arclivo-school/storage /srv/arclivo-school/temp && \
    chown -R arclivo:arclivo /srv/arclivo-school

COPY --from=builder --chown=arclivo:arclivo /app/apps/web/.next/standalone ./
COPY --from=builder --chown=arclivo:arclivo /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=arclivo:arclivo /app/apps/web/public ./apps/web/public

USER arclivo
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "apps/web/server.js"]

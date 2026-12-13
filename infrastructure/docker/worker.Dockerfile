# syntax=docker/dockerfile:1.7
FROM node:24-bookworm-slim AS base

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@10.28.0 --activate

FROM base AS builder
WORKDIR /app

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml tsconfig.base.json ./
COPY apps/worker/package.json ./apps/worker/
COPY apps/web/package.json ./apps/web/
COPY packages/ ./packages/
COPY infrastructure/domain-agent/package.json ./infrastructure/domain-agent/

RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter @arclivo/worker...

COPY apps/worker ./apps/worker

RUN pnpm --filter @arclivo/database generate

FROM node:24-bookworm-slim AS runner
WORKDIR /app

ENV NODE_ENV=production

RUN groupadd --system --gid 1001 arclivo && \
    useradd --system --uid 1001 --gid 1001 arclivo && \
    mkdir -p /srv/arclivo-school/storage && \
    chown -R arclivo:arclivo /srv/arclivo-school

COPY --from=builder --chown=arclivo:arclivo /app /app

USER arclivo

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "const net=require('node:net');const u=new URL(process.env.REDIS_URL||'redis://redis:6379');const s=net.createConnection(Number(u.port||6379),u.hostname,()=>process.exit(0));s.setTimeout(2500,()=>process.exit(1));s.on('error',()=>process.exit(1));"

CMD ["pnpm", "--filter", "@arclivo/worker", "start"]

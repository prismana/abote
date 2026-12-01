# syntax=docker/dockerfile:1

# ---------- Stage 1: build the React client + deps ----------
FROM oven/bun:1-alpine AS builder
WORKDIR /app

# Install dependencies first so the layer caches across source changes.
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY tsconfig.json vite.config.ts drizzle.config.ts ./
COPY shared ./shared
COPY server ./server
COPY client ./client

RUN bun run build

# ---------- Stage 2: lean runtime ----------
FROM oven/bun:1-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000 \
    DATABASE_PATH=/app/data/workout.db

COPY package.json bun.lock ./
RUN bun install --production --frozen-lockfile && rm -rf /root/.bun/install/cache

# Server + shared contracts + migrations (migrations live under server/db/migrations).
COPY --from=builder /app/server ./server
COPY --from=builder /app/shared ./shared
COPY --from=builder /app/dist/client ./dist/client

# SQLite lives here; docker-compose / -v mounts a volume over it.
RUN mkdir -p /app/data

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD bun -e 'const res = await fetch("http://127.0.0.1:3000/api/health"); if (!res.ok) process.exit(1)'

CMD ["bun", "server/index.ts"]

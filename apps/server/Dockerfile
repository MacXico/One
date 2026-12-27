# Multi-stage production Dockerfile for PitchCraft Cricket authoritative server
# Build context must be the monorepo root (docker build -f apps/server/Dockerfile .)

FROM node:22-bookworm-slim AS builder

# Native toolchain required for better-sqlite3 compilation
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/engine/package.json ./packages/engine/
COPY apps/server/package.json ./apps/server/
COPY apps/web/package.json ./apps/web/

RUN npm ci --workspace=@pitchcraft/engine --workspace=@pitchcraft/server --include-workspace-root

COPY packages/engine ./packages/engine
COPY apps/server ./apps/server

RUN npm run build:engine && npm run build:server
RUN npm prune --omit=dev --workspace=@pitchcraft/engine --workspace=@pitchcraft/server --include-workspace-root

FROM node:22-bookworm-slim AS runtime

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4000
ENV DATABASE_PATH=/data/pitchcraft.sqlite

RUN mkdir -p /data && chown node:node /data

COPY --from=builder --chown=node:node /app/package.json ./package.json
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/packages/engine/package.json ./packages/engine/package.json
COPY --from=builder --chown=node:node /app/packages/engine/dist ./packages/engine/dist
COPY --from=builder --chown=node:node /app/apps/server/package.json ./apps/server/package.json
COPY --from=builder --chown=node:node /app/apps/server/dist ./apps/server/dist

USER node

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "const p=process.env.PORT||4000;fetch('http://127.0.0.1:'+p+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "apps/server/dist/index.js"]

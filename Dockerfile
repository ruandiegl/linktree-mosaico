FROM node:22-bookworm-slim@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb AS base
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
ENV TZ=UTC

FROM base AS build
ENV PRISMA_SKIP_POSTINSTALL_GENERATE=true
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci
COPY . .
ARG VITE_POSTHOG_PROJECT_TOKEN
ARG VITE_POSTHOG_HOST
RUN DATABASE_URL=postgresql://build:unused@localhost:5432/build npm run db:generate && npm run build

FROM build AS tooling
RUN mkdir -p /app/.local /app/data/assets /app/data/mail /app/node_modules/.vite /app/node_modules/.vite-temp /app/node_modules/.vitest-cache && chown -R node:node /app/.local /app/data /app/node_modules/.vite /app/node_modules/.vite-temp /app/node_modules/.vitest-cache
USER node
CMD ["node", "--version"]

FROM build AS production-dependencies
# npm retains these dev tools as optional peers of @prisma/client.
# The generated client and native engines remain available to the runtime.
RUN npm prune --omit=dev --ignore-scripts && node -e "const fs=require('node:fs');for(const name of ['prisma','typescript']){fs.rmSync('/app/node_modules/'+name,{recursive:true,force:true});for(const bin of name==='prisma'?['prisma']:['tsc','tsserver'])fs.rmSync('/app/node_modules/.bin/'+bin,{force:true});}"

FROM base AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4310
COPY --from=production-dependencies --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/package*.json ./
RUN mkdir -p /app/.local /app/data/assets /app/data/mail && chown -R node:node /app/.local /app/data
USER node
EXPOSE 4310
HEALTHCHECK --interval=5s --start-period=10s --timeout=3s --retries=6 CMD node -e "fetch('http://127.0.0.1:4310/api/v1/health/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/server/index.js"]

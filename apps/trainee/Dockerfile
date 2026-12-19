FROM node:24-bookworm-slim@sha256:f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f AS build
WORKDIR /app

RUN npm install -g pnpm@12.14.0

# Install dependencies before copying the rest of the repo for better caching.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/coach/package.json apps/coach/package.json
COPY apps/landing-page/package.json apps/landing-page/package.json
COPY apps/trainee/package.json apps/trainee/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/schema/package.json packages/schema/package.json
COPY packages/storage/package.json packages/storage/package.json
COPY packages/theme/package.json packages/theme/package.json
COPY packages/ui/package.json packages/ui/package.json

RUN pnpm install --frozen-lockfile --ignore-scripts
# Lifecycle scripts are dev-machine setup here (root `prepare` = `vp config`).
# Re-run only the two build scripts the workspace approves:
RUN pnpm rebuild esbuild @hugeicons/svelte

COPY . .

# The SvelteKit build imports auth modules, which instantiate the DB client.
# These values are only needed to satisfy module initialization at build time.
ENV DATABASE_URL=postgres://build:build@127.0.0.1:5432/build
ENV AUTH_URL=http://localhost:5173
ENV BETTER_AUTH_SECRET=build-only-secret-0000000000000000
ENV COACH_APP_URL=http://localhost:5174
ENV TRAINEE_APP_URL=http://localhost:5175
ENV COOKIE_DOMAIN=.localhost

RUN pnpm --filter trainee build

# pnpm 12's dedicated deploy lockfile fails on this workspace's catalog
# overrides; the legacy implementation vendors workspace packages correctly.
FROM build AS deploy
RUN pnpm --filter trainee --prod deploy --legacy --ignore-scripts /prod

FROM node:24-bookworm-slim@sha256:f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f AS runtime
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
# Avatar and plan-request media uploads go through this Node server.
ENV BODY_SIZE_LIMIT=12M

COPY --from=deploy --chown=node:node /prod ./
COPY --from=build --chown=node:node /app/apps/trainee/build ./build

USER node
EXPOSE 3000

CMD ["node", "build"]

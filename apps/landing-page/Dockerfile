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

# The SvelteKit build imports the auth module, which validates and uses these
# values during module initialization. Production values are injected at runtime.
ENV DATABASE_URL=postgres://build:build@127.0.0.1:5432/build
ENV AUTH_URL=http://localhost:5173
ENV ORIGIN=http://localhost:5173
ENV BETTER_AUTH_SECRET=build-only-secret-0000000000000000
ENV COACH_APP_URL=http://localhost:5174
ENV TRAINEE_APP_URL=http://localhost:5175
ENV COOKIE_DOMAIN=.localhost
ENV OTP_API_KEY=build-only-otp-key
ENV RESEND_API_KEY=build-only-resend-key

RUN pnpm --filter landing-page build

# pnpm 12's dedicated deploy lockfile fails on this workspace's catalog
# overrides; the legacy implementation vendors workspace packages correctly.
FROM build AS deploy
RUN pnpm --filter landing-page --prod deploy --legacy --ignore-scripts /prod

FROM node:24-bookworm-slim@sha256:f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f AS runtime
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0

COPY --from=deploy --chown=node:node /prod ./
COPY --from=build --chown=node:node /app/apps/landing-page/build ./build
# Migrations run from outside node_modules: Node refuses to type-strip there.
COPY --from=build --chown=node:node /app/packages/db/src ./db/src
COPY --from=build --chown=node:node /app/packages/db/drizzle ./db/drizzle
COPY --from=build --chown=node:node /app/packages/db/package.json ./db/package.json
COPY --chown=node:node apps/landing-page/entrypoint.sh ./entrypoint.sh
RUN chmod +x ./entrypoint.sh

USER node
EXPOSE 3000

ENTRYPOINT ["/app/entrypoint.sh"]
CMD ["node", "build"]

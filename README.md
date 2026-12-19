# Vite+ Monorepo Starter

A starter for creating a Vite+ monorepo.

## Development

- Check everything is ready:

```bash
vp run ready
```

- Run the tests:

```bash
vp run -r test
```

- Build the monorepo:

```bash
vp run -r build
```

- Run the development server:

```bash
vp run dev
```

## Testing

- Unit and integration tests (Vitest, real Postgres for remote functions):

```bash
vp run test            # every workspace package
vp run test:integration # coach + trainee integration suites
```

Integration tests derive their own database from `DATABASE_URL`
(`gymlab` -> `gymlab_coach_test` / `gymlab_trainee_test`). Copy
`.env.test.example` to `.env.test` to override it or point `OTP_API_URL` at the
OTP stub. A database name must end in `_test` or the helpers refuse to run.

- End-to-end tests (Playwright, mobile emulation):

```bash
vp run test:e2e        # or: pnpm --filter e2e exec playwright test --ui
```

The Playwright config starts the OTP stub and the three dev servers against
`gymlab_e2e_test`; ports 5173-5175 must be free.

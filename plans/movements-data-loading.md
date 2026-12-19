# Plan: Movements page data loading via remote function

## Context

The coach's **Movements** page (`apps/coach/src/routes/movements/+page.svelte`) currently
renders from an in-memory `movementStore` seeded with hardcoded mock data
(`apps/coach/src/lib/features/movement/mock.ts`). There is no database backing for
movements yet, and no remote function to fetch them.

Goal: load the movements list from Postgres through a Svelte remote function
(`$app/server` `query`) defined in a new `data.remote.ts` inside the movement feature,
with server-side pagination (limit 10). No UI pagination controls are needed yet —
the page just fetches the first page.

## Approach

1. Add a `getMovementsFn` remote query in
   `apps/coach/src/lib/features/movement/data.remote.ts`, mirroring the pattern of
   `getPlansByTypeFn` (in `apps/coach/src/lib/features/plan/data.remote.ts`):
    - Input schema: `{ page, limit, categoryId?, search? }` (reuse
      `getMovementsPayloadSchema` from `@fitness/schema` where possible).
    - Auth check via `getRequestEvent().locals.user`, `error(400/401)` otherwise.
    - Query `movement` joined with `movementCategory` + `category`, filtered by
      `category` and/or `search` (name/description/category name ILIKE), ordered by
      `createdAt DESC` for stable pagination, `LIMIT 10 OFFSET ...`.
    - Return `{ data: Movement[], pagination: {...} }` shape consistent with
      `APIResponse` used elsewhere.
2. Update `apps/coach/src/routes/movements/+page.svelte` to call
   `getMovementsFn` with `await` in a `$derived`, replacing the `movementStore.list`
   call. Keep the tabs (categories) and search box wired to the query params.
3. Keep `movementStore` for create/edit flows (form state) but stop using it for the
   list on this page.

## Files to modify

- `apps/coach/src/lib/features/movement/data.remote.ts` — **new** remote function.
- `apps/coach/src/routes/movements/+page.svelte` — switch to remote data.
- `apps/coach/src/lib/features/movement/index.ts` — re-export the new remote fn for
  convenience (optional; match how `plan` exports `getPlansByTypeFn`).

## Reuse

- Pattern: `getPlansByTypeFn` in `apps/coach/src/lib/features/plan/data.remote.ts`
  (pagination, `getRequestEvent`, `error`, `getDb`, `getColumns`, `count` total,
  `APIResponse` shape).
- Pattern: `getTraineesFn` in `apps/coach/src/lib/features/trainee/data.remote.ts`
  (joins with `user`, mapping helpers).
- Schema types: `Movement`, `Category` from `@fitness/schema`
  (`packages/schema/src/movement.types.ts`).
- Existing payload schema: `getMovementsPayloadSchema` in
  `packages/schema/src/movement.types.ts` (category + search).
- DB tables: `movement`, `category`, `movementCategory` from `@fitness/db`.

## Open question for the user

**How should "movements created by that coach" be modeled?** The current
`movement` table has **no `coachId` column** — it is a shared library, not
per-coach. Options:

- (A) Add a `coachId` column to `movement` (schema change + migration) so each
  coach owns their movements, and filter by `coachId = locals.user.id`.
- (B) Reuse the existing `video.coachId` relationship: list movements that have at
  least one `video` row owned by the coach (no schema change).
- (C) The phrase was loose; just list all movements in the shared library for now
  (no schema change, no ownership filter).

Which is intended? This affects the query and whether a migration is needed.

## Steps

- [ ] Resolve the ownership question above.
- [ ] Create `data.remote.ts` with `getMovementsFn` (pagination limit 10, category + search filters).
- [ ] Update `movements/+page.svelte` to use the remote function.
- [ ] Re-export from `movement/index.ts`.
- [ ] Run `vp check` / `vp test` for the coach app.

## Verification

- `vp dev` the coach app, open `/movements`, confirm movements render from DB
  (not mock) and that category tabs + search filter the server-queried list.
- Confirm 401 when unauthenticated and that pagination returns 10 items.

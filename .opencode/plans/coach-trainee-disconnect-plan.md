# Coach–Trainee Disconnect: Implementation Recommendation

_Design notes for letting a coach remove a trainee, or a trainee leave their coach. Decisions finalized after code review._

## Core Recommendation

Disconnecting should only sever the relationship, never delete anything. In practice, set `trainee.coachId = null` and close out whatever is in flight. Everything else stays as history.

## Decisions

1. **Suspension:** Disconnect clears `is_suspended`/`suspension_reason`. The `/ban` page gets a disconnect button so a suspended trainee can leave their coach themselves.
2. **Ended reason:** `plan` gets a nullable `endedReason` enum (`coach_removed` | `trainee_left`), set at disconnect time by initiator. Natural completion leaves it `null`.
3. **Visibility:** The generic rule is replaced by named query fixes (see Visibility Rules).
4. **Coach history:** Progress is **not** stripped. The coach keeps read-only access to plans they authored, including frozen progress.
5. **Active plan:** At disconnect there is no active plan anymore — the previously active plan becomes history (`completedAt = now`, `endedReason` set). Reconnecting to the same coach does **not** reactivate it; a new plan must be created. "Current/active plan" is streamlined to one definition in both apps (see below).
6. **Notifications:** Both-side notifications are part of the core transaction steps, not a later phase. After disconnect, neither side receives plan/progress notifications about the other (see Notification Isolation).

## What Happens to Each Thing

**Plans (workout and diet):** Keep them. Each plan already stores both `coachId` and `traineeId`, so it survives as a historical record for both sides. The trainee keeps read-only access to past plans, and the coach keeps the plans they authored, with progress.

**The active plan:** Close it on disconnect by setting `completedAt = now()` and `endedReason` (`coach_removed` when the coach initiates, `trainee_left` when the trainee initiates — including from the `/ban` page). It then shows up in history instead of as "current" on both sides. Progress is derived from sessions, so partial progress is preserved as-is.

**Sessions and workouts:** Don't touch them. Half-finished sessions and `plan_movement` statuses stay as they were. All trainee mutation paths key off the _active_ plan, so an ended plan is read-only in practice.

**Pending plan requests:** Mark them `rejected` (the enum already has it) and call `notifyPlanRequestsChanged(coachId)` so the coach's badge updates. Leaving them `pending` would leave ghost requests in the coach's inbox and permanently block the trainee's one-pending-request slot.

**Suspension:** Cleared in the same transaction (`is_suspended = false`, `suspension_reason = null`), regardless of initiator. Nobody can be suspended-and-coachless: coach-side removal clears it, and the `/ban` page button lets the trainee clear it by leaving.

**Movements and videos:** The coach's library is untouched. `plan_movement` uses `RESTRICT` on movements, which is good, since old plans can't break. Trainee stream/thumbnail endpoints already authorize via `plan.traineeId` (verified — no change needed), so history videos keep playing.

## The Disconnect Transaction (shared helper)

One helper in `packages/db`, called by all three entry points (coach remove, trainee leave, `/ban` action), with `endedReason` as a required parameter. Best-effort notifications inside, after commit:

1. Conditional link cut: `UPDATE trainee SET coachId = null, is_suspended = false, suspension_reason = null WHERE id = ? AND coachId = ?` returning the row. No row ⇒ already disconnected; roll back, caller surfaces its existing "not your trainee / no coach" error. A repeat call mid-transaction changes nothing (idempotent double-tap).
2. Close active plans: `UPDATE plan SET completedAt = now, endedReason = ? WHERE traineeId = ? AND coachId = ? AND completedAt IS NULL`.
3. Reject pending plan requests for the pair.
4. Notify: `notifyCoachPlanProgressChanged(oldCoachId)`, `notifyPlanRequestsChanged(oldCoachId)`, `notifyTraineeStatusChanged(traineeId)` — each best-effort so a notify failure never fails the disconnect.

The accepted `coachTraineeRequest` row is left untouched as history.

## "Current Plan" — One Definition

> **Active plan** = newest plan with `completedAt IS NULL AND endedReason IS NULL AND plan.coachId = trainee's current coach`, per type (workout and diet independent).
> **Latest plan** = newest regardless — archive/history viewing only, never labelled "current."

## Visibility Rules

**Coach after disconnect:** Trainee drops out of the trainees list and detail (queries filter `trainee.coachId`). Current-trainee surfaces exclude them (see fixes below). Authored-plan history stays: plans list and plan detail remain scoped by `plan.coachId` only, including frozen progress — read-only in practice.

**Trainee switching coaches:** Every coach query fetching a trainee's plans filters by `plan.coachId = currentCoach` as well as `traineeId`, plus `completedAt IS NULL` where it means "current". Named fixes:

- `latestPlansForTrainees` (coach trainee list): add `plan.coachId = coachId AND completedAt IS NULL` — today it leaks the previous coach's newest plan to a new coach.
- `readTraineeDetail`: split _current_ (active, own plans only) from _history_ (all other own plans, newest first) instead of treating the newest plan as current regardless of completion.
- `readTraineesProgressOverview`: add `trainee.coachId = coachId` so disconnected trainees leave the dashboard.
- Trainee-list pending-request counts: add `planRequest.coachId = coachId`.
- Coach composer active-plan-types query: add `plan.coachId = coachId`.
- `getPlanSessionsWithMovements` / `getPlanMealsOf`: require `plan.coachId = locals.user.id` (currently no coach check at all — pre-existing hole closed here).

**Trainee side:**

- `getActivePlan` / `getActivePlanTypes` (`lib/server/plan.ts`): scope to the trainee's current coach — a coach-less trainee has no active plan by construction.
- `/plan` page: remove the 404 when `coachId` is null but a latest plan exists; render it as latest/history with frozen progress and `coach: null`.
- `replayActivePlan`: only act when the latest plan is active under the current coach.
- Trainee's own history keeps querying by `traineeId` only, so they see plans from every coach they've had.

**Reconnecting to the same coach:** History becomes linked again (authored plans visible to that coach, all plans visible to the trainee), but the disconnect-ended plan does **not** become active again — coach and trainee must create a new plan. Reconnection itself goes through the existing request/accept flow.

## Notification Isolation

After disconnect, neither side receives the other's plan/progress notifications. This holds structurally once the above lands:

- Trainee workout completions notify `currentPlan.coachId`, and `currentPlan` is now active-under-current-coach only — the old coach receives nothing.
- The old coach cannot create plans for the trainee (creation already requires `trainee.coachId = coach`), so `trainee_plans_changed` to the trainee stops.
- Plan-request creation uses the trainee's current `coachId` and is blocked while coach-less.
- Suspend/unban already require the pair link.

Regression test: disconnect, reconnect to a new coach, complete movements on the new plan — only the new coach's progress channel fires.

## Schema

One migration: `plan_ended_reason` enum (`coach_removed`, `trainee_left`) + nullable `plan.endedReason`. Rank query counts a plan as completed only when `completedAt IS NOT NULL AND endedReason IS NULL`, so disconnects cannot inflate coach rank. The marker must land with this feature — `plan` has no `updatedAt`, so overloading `completedAt` without a marker would be permanently indistinguishable later.

## UX

- **Coach:** confirm drawer on the trainee detail header (next to suspend/unban): removing ends the active plan, history stays, trainee can connect elsewhere. On success, back to the trainees list.
- **Trainee:** confirm drawer on the my-coach/profile surface, different wording (you are leaving; your active plan ends; history stays).
- **`/ban` page:** a "disconnect from coach" button with the same confirmation. Implemented as a **form action** on the ban page, not a remote function — `hooks.server.ts` blocks all remote endpoints for suspended trainees, while the `isBanPage` branch allows page actions. On success, redirect home (suspension cleared, coach-less state). Shows only when `coachId` is linked.

## Tests

- DB spec for the shared helper: link cut, suspension cleared, only that pair's active plans ended with the correct reason, pending requests rejected, repeat call errors without side effects, other coaches'/trainees' plans untouched, rank excludes ended plans.
- Remote-function specs in both apps (coach remove, trainee leave) mirroring the suspend/unban specs.
- E2E alongside `suspension.spec.ts`: ban page disconnect lands home coach-less; coach removal notifies both sides.

## Implementation Order

1. Schema + migration, rank query.
2. Shared disconnect helper in `packages/db` + spec.
3. "Current plan" query streamlining (trainee `plan.ts`, `/plan` page, coach trainee/plan queries) + authz on plan sessions/meals queries.
4. Coach remove command + UI. Trainee leave command + UI. `/ban` action + button.
5. Run `vp check` / tests.

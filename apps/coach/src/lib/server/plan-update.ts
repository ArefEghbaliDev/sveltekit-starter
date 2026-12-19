import { and, eq, inArray } from "drizzle-orm";
import { getDb, movement, plan, planMeal, planMovement, planSession, type Database } from "@fitness/db";
import type { MealDraft, PlanType, PlanUpdate, SessionDraft } from "@fitness/schema";
import { readPlanHasStarted } from "./plan-progress.ts";

type DbTransaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

/** The movement library is coach-owned, so a plan may only reference its own movements. */
export async function ownsMovements(db: Database | DbTransaction, coachId: string, movementIds: string[]): Promise<boolean> {
    if (!movementIds.length) return true;

    const ownedMovements = await db
        .select({ id: movement.id })
        .from(movement)
        .where(and(eq(movement.coachId, coachId), inArray(movement.id, movementIds)));

    return ownedMovements.length === movementIds.length;
}

export async function insertPlanContent(
    tx: DbTransaction,
    planId: string,
    type: PlanType,
    sessions: SessionDraft[],
    meals: MealDraft[],
) {
    if (type === "workout") {
        // Sessions are ordered flatly across the whole plan.
        for (const [index, session] of sessions.entries()) {
            const [sessionRow] = await tx
                .insert(planSession)
                .values({
                    planId,
                    position: index + 1,
                    name: session.name,
                    notes: session.notes?.trim() || null,
                })
                .returning({ id: planSession.id });

            await tx.insert(planMovement).values(
                session.movements.map((movementItem, movementIndex) => ({
                    sessionId: sessionRow.id,
                    movementId: movementItem.movementId,
                    position: movementIndex + 1,
                    sets: movementItem.sets,
                    reps: movementItem.reps,
                    description: movementItem.description?.trim() || null,
                    supersetGroup: movementItem.supersetGroup ?? null,
                })),
            );
        }
    } else {
        // Meals are ordered within their own day.
        const dayCounters = new Map<number, number>();

        const mealRows = meals.map((meal) => {
            const position = (dayCounters.get(meal.dayOfWeek) ?? 0) + 1;
            dayCounters.set(meal.dayOfWeek, position);

            return {
                planId,
                dayOfWeek: meal.dayOfWeek,
                position,
                name: meal.name,
                description: meal.description?.trim() || null,
                calories: meal.calories ?? null,
            };
        });

        if (mealRows.length) await tx.insert(planMeal).values(mealRows);
    }
}

export type UpdatePlanOutcome =
    | { ok: true; planId: string; traineeId: string }
    | { ok: false; status: 404 }
    | {
          ok: false;
          field: "planId" | "sessions" | "meals" | "form";
          message: string;
      };

/**
 * Edits a plan in place. Trainee and type always come from the stored row.
 * A workout plan is locked once the trainee has started it (replacing its
 * sessions would destroy that progress); a diet plan has no progress, so it
 * stays editable while active. Completed/ended plans are locked for both.
 *
 * Plain function (not a remote wrapper) so the gates can be unit-tested
 * without driving the form endpoint machinery.
 */
export async function applyPlanUpdate(coachId: string, data: PlanUpdate): Promise<UpdatePlanOutcome> {
    const db = getDb();

    return db.transaction(async (tx): Promise<UpdatePlanOutcome> => {
        const [planRow] = await tx.select().from(plan).where(eq(plan.id, data.planId)).for("update").limit(1);

        if (!planRow || planRow.coachId !== coachId) return { ok: false, status: 404 };

        if (planRow.completedAt || planRow.endedReason)
            return {
                ok: false,
                field: "planId",
                message: "این برنامه به پایان رسیده و قابل ویرایش نیست",
            };

        if (planRow.type === "workout") {
            if (!data.sessions.length) return { ok: false, field: "sessions", message: "حداقل یک جلسه اضافه کنید" };

            // Lock the sessions first so a trainee starting a movement
            // mid-edit serializes with the started check below.
            await tx.select({ id: planSession.id }).from(planSession).where(eq(planSession.planId, planRow.id)).for("update");

            if (await readPlanHasStarted(planRow.id, tx))
                return {
                    ok: false,
                    field: "planId",
                    message: "این برنامه شروع شده و قابل ویرایش نیست",
                };

            const movementIds = [
                ...new Set(data.sessions.flatMap((session) => session.movements.map((movementItem) => movementItem.movementId))),
            ];

            if (!(await ownsMovements(tx, coachId, movementIds)))
                return {
                    ok: false,
                    field: "form",
                    message: "یکی از حرکت‌های انتخاب‌شده در کتابخانه شما نیست",
                };
        } else if (!data.meals.length) {
            return { ok: false, field: "meals", message: "حداقل یک وعده اضافه کنید" };
        }

        await tx
            .update(plan)
            .set({
                title: data.plan.title,
                description: data.plan.description?.trim() || null,
                duration: data.plan.duration,
            })
            .where(eq(plan.id, planRow.id));

        // Safe to replace wholesale: workout plans reach here only when
        // nothing has been started, and diet plans carry no progress.
        await tx.delete(planSession).where(eq(planSession.planId, planRow.id));
        await tx.delete(planMeal).where(eq(planMeal.planId, planRow.id));
        await insertPlanContent(tx, planRow.id, planRow.type, data.sessions, data.meals);

        return { ok: true, planId: planRow.id, traineeId: planRow.traineeId };
    });
}

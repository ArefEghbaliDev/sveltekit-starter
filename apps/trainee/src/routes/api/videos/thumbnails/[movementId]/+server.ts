import { redirect, type RequestHandler } from "@sveltejs/kit";
import { and, eq } from "drizzle-orm";
import { z } from "zod/v4";
import { getDb, movement, plan, planMovement, planSession } from "@fitness/db";
import { createVideoStorage } from "#lib/server/storage.ts";

const uuidSchema = z.uuid();

/** Redirects to the movement's cover for a trainee's own workout plan. */
export const GET: RequestHandler = async ({ locals, params }) => {
    if (!locals.user) {
        return Response.json({ error: "لطفا ابتدا وارد سیستم شوید" }, { status: 401 });
    }

    const parsed = uuidSchema.safeParse(params.movementId);
    if (!parsed.success) {
        return Response.json({ error: "شناسه حرکت نامعتبر است" }, { status: 400 });
    }

    const db = getDb();
    const [row] = await db
        .select({ thumbnail: movement.thumbnail })
        .from(planMovement)
        .innerJoin(movement, eq(movement.id, planMovement.movementId))
        .innerJoin(planSession, eq(planSession.id, planMovement.sessionId))
        .innerJoin(plan, eq(plan.id, planSession.planId))
        .where(and(eq(planMovement.id, parsed.data), eq(plan.traineeId, locals.user.id), eq(plan.type, "workout")))
        .limit(1);

    if (!row) {
        return Response.json({ error: "حرکت پیدا نشد" }, { status: 404 });
    }
    if (!row.thumbnail) {
        return Response.json({ error: "تصویر حرکت هنوز آماده نیست" }, { status: 404 });
    }

    const storage = createVideoStorage();
    throw redirect(302, await storage.presignGet(row.thumbnail), { external: true });
};

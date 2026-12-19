import { redirect, type RequestHandler } from "@sveltejs/kit";
import { and, eq } from "drizzle-orm";
import { z } from "zod/v4";
import { getDb, movement, plan, planMovement, planSession } from "@fitness/db";
import { isPublicVideoKey } from "@fitness/storage";
import { createVideoStorage } from "#lib/server/storage.ts";

const uuidSchema = z.uuid();

/**
 * Redirects to a library video used by one of the trainee's workout movements.
 * `movementId` is a plan_movement id, matching the thumbnail route.
 */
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
        .select({ videoUrl: movement.videoUrl })
        .from(planMovement)
        .innerJoin(movement, eq(movement.id, planMovement.movementId))
        .innerJoin(planSession, eq(planSession.id, planMovement.sessionId))
        .innerJoin(plan, eq(plan.id, planSession.planId))
        .where(and(eq(planMovement.id, parsed.data), eq(plan.traineeId, locals.user.id), eq(plan.type, "workout")))
        .limit(1);

    if (!row?.videoUrl || !isPublicVideoKey(row.videoUrl)) {
        return Response.json({ error: "ویدیو پیدا نشد" }, { status: 404 });
    }

    throw redirect(302, await createVideoStorage().presignGet(row.videoUrl), { external: true });
};

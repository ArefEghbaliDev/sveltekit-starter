import { redirect, type RequestHandler } from "@sveltejs/kit";
import { and, eq } from "drizzle-orm";
import { getDb, movement, plan, planMovement, planSession, video } from "@fitness/db";
import { completeVideoRequestSchema } from "@fitness/schema";
import { createVideoStorage } from "#lib/server/storage.ts";

export const GET: RequestHandler = async ({ locals, params }) => {
    if (!locals.user) {
        return Response.json({ error: "لطفا ابتدا وارد سیستم شوید" }, { status: 401 });
    }

    const parsed = completeVideoRequestSchema.safeParse({ videoId: params.videoId });
    if (!parsed.success) {
        return Response.json({ error: "شناسه ویدیو نامعتبر است" }, { status: 400 });
    }

    const db = getDb();
    const [row] = await db
        .select({ compressedKey: video.compressedKey })
        .from(video)
        .innerJoin(movement, eq(movement.id, video.movementId))
        .innerJoin(planMovement, eq(planMovement.movementId, movement.id))
        .innerJoin(planSession, eq(planSession.id, planMovement.sessionId))
        .innerJoin(plan, eq(plan.id, planSession.planId))
        .where(
            and(
                eq(video.id, parsed.data.videoId),
                eq(video.status, "ready"),
                eq(plan.traineeId, locals.user.id),
                eq(plan.type, "workout"),
            ),
        )
        .limit(1);

    if (!row?.compressedKey) {
        return Response.json({ error: "ویدیو پیدا نشد" }, { status: 404 });
    }

    const storage = createVideoStorage();
    throw redirect(302, await storage.presignGet(row.compressedKey), { external: true });
};

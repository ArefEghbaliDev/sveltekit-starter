import { type RequestHandler } from "@sveltejs/kit";
import { getDb, schema } from "@fitness/db";
import { eq, and } from "drizzle-orm";
import { createVideoStorage } from "#lib/server/storage.ts";
import { completeVideoRequestSchema } from "@fitness/schema";

export const DELETE: RequestHandler = async ({ locals, params }) => {
    if (!locals.user) {
        return Response.json({ error: "لطفا ابتدا وارد سیستم شوید" }, { status: 401 });
    }

    const parsed = completeVideoRequestSchema.safeParse({ videoId: params.videoId });
    if (!parsed.success) {
        return Response.json({ error: "شناسه ویدیو نامعتبر است" }, { status: 400 });
    }
    const { videoId } = parsed.data;

    const db = getDb();
    const storage = createVideoStorage();

    const [video] = await db.select().from(schema.video).where(eq(schema.video.id, videoId));
    if (!video) {
        return Response.json({ error: "ویدیو پیدا نشد" }, { status: 404 });
    }
    if (video.coachId !== locals.user.id) {
        return Response.json({ error: "دسترسی به این ویدیو مجاز نیست" }, { status: 403 });
    }

    if (video.movementId) {
        await db.update(schema.movement).set({ videoUrl: null }).where(eq(schema.movement.id, video.movementId));

        // Only clear the cover if it is this video's own frame; a custom cover survives.
        if (video.thumbKey) {
            await db
                .update(schema.movement)
                .set({ thumbnail: null })
                .where(and(eq(schema.movement.id, video.movementId), eq(schema.movement.thumbnail, video.thumbKey)));
        }
    }

    try {
        await storage.remove(video.originalKey, storage.bucketOriginal);
    } catch {
        /* original may already be gone */
    }
    if (video.compressedKey) {
        try {
            await storage.remove(video.compressedKey, storage.bucketReady);
        } catch {
            /* best effort */
        }
    }
    if (video.thumbKey) {
        try {
            await storage.remove(video.thumbKey, storage.bucketReady);
        } catch {
            /* best effort */
        }
    }

    await db.delete(schema.video).where(eq(schema.video.id, videoId));

    return Response.json({ ok: true });
};

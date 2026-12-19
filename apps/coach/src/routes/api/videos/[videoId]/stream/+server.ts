import { redirect, type RequestHandler } from "@sveltejs/kit";
import { getDb, schema } from "@fitness/db";
import { eq } from "drizzle-orm";
import { createVideoStorage } from "#lib/server/storage.ts";
import { completeVideoRequestSchema } from "@fitness/schema";

export const GET: RequestHandler = async ({ locals, params }) => {
    if (!locals.user) {
        return Response.json({ error: "لطفا ابتدا وارد سیستم شوید" }, { status: 401 });
    }

    const parsed = completeVideoRequestSchema.safeParse({ videoId: params.videoId });
    if (!parsed.success) {
        return Response.json({ error: "شناسه ویدیو نامعتبر است" }, { status: 400 });
    }
    const { videoId } = parsed.data;

    const db = getDb();
    const [video] = await db.select().from(schema.video).where(eq(schema.video.id, videoId));
    if (!video) {
        return Response.json({ error: "ویدیو پیدا نشد" }, { status: 404 });
    }
    if (video.coachId !== locals.user.id) {
        return Response.json({ error: "دسترسی به این ویدیو مجاز نیست" }, { status: 403 });
    }
    if (video.status !== "ready" || !video.compressedKey) {
        return Response.json({ error: "ویدیو هنوز آماده پخش نیست" }, { status: 404 });
    }

    const storage = createVideoStorage();
    const url = await storage.presignGet(video.compressedKey, undefined, storage.bucketReady);
    throw redirect(302, url, { external: true });
};

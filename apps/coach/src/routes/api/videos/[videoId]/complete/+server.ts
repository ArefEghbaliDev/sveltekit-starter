import { type RequestHandler } from "@sveltejs/kit";
import { getDb, schema } from "@fitness/db";
import { eq, sql } from "drizzle-orm";
import { createVideoStorage } from "#lib/server/storage.ts";
import { completeVideoRequestSchema } from "@fitness/schema";

export const POST: RequestHandler = async ({ locals, params }) => {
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

    try {
        await storage.head(video.originalKey, storage.bucketOriginal);
    } catch {
        return Response.json({ error: "بارگذاری ویدیو در Storage تأیید نشد" }, { status: 409 });
    }

    // A failed video keeps its original object, so it can be re-queued in place
    // instead of forcing the coach to upload the file again.
    await db
        .update(schema.video)
        .set({
            updatedAt: new Date(),
            ...(video.status === "failed" ? { status: "pending" as const, attempts: 0, error: null } : {}),
        })
        .where(eq(schema.video.id, videoId));
    // NOTIFY does not accept bind parameters; pg_notify is a regular function.
    await db.execute(sql`select pg_notify('video_jobs', ${videoId})`);

    return Response.json({ ok: true });
};

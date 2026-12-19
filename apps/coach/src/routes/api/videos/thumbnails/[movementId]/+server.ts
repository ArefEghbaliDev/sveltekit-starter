import { redirect, type RequestHandler } from "@sveltejs/kit";
import z from "zod/v4";
import { and, eq } from "drizzle-orm";
import { getDb, movement } from "@fitness/db";
import { createVideoStorage } from "#lib/server/storage.ts";

const uuidSchema = z.uuid();

/** Redirects to the movement's cover, whether it is the video frame or a custom upload. */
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
        .from(movement)
        .where(and(eq(movement.id, parsed.data), eq(movement.coachId, locals.user.id)))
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

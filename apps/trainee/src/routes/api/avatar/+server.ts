import { type RequestHandler } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import { getDb, user } from "@fitness/db";
import { AVATAR_MIME_TYPES, MAX_AVATAR_BYTES } from "@fitness/schema";
import { avatarKeyFromUrl, avatarObjectKey, avatarUrlForKey, sniffImageMime, type AvatarExtension } from "@fitness/storage";
import { createVideoStorage } from "#lib/server/storage.ts";

const EXTENSION_BY_MIME: Record<"image/jpeg" | "image/png" | "image/webp", AvatarExtension> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
};

/** Uploads an avatar and persists its relative URL on the current user's row. */
export const POST: RequestHandler = async ({ locals, request }) => {
    if (!locals.user) {
        return Response.json({ error: "لطفا ابتدا وارد سیستم شوید" }, { status: 401 });
    }

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
        return Response.json({ error: "تصویری انتخاب نشده است" }, { status: 400 });
    }
    if (file.size === 0) {
        return Response.json({ error: "فایل تصویر خالی است" }, { status: 400 });
    }
    if (file.size > MAX_AVATAR_BYTES) {
        return Response.json({ error: "حجم عکس باید کمتر از ۵ مگابایت باشد" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const mimeType = sniffImageMime(buffer);
    if (!mimeType || !AVATAR_MIME_TYPES.includes(mimeType)) {
        return Response.json({ error: "فقط تصویر JPG، PNG یا WebP مجاز است" }, { status: 400 });
    }

    const storage = createVideoStorage();
    const key = avatarObjectKey(EXTENSION_BY_MIME[mimeType]);
    const url = avatarUrlForKey(key);

    if (!url) {
        return Response.json({ error: "ذخیره عکس ناموفق بود" }, { status: 500 });
    }

    try {
        await storage.putObject(storage.bucketReady, key, buffer, mimeType);
    } catch (err) {
        console.error("avatar upload failed", err);
        return Response.json({ error: "ذخیره عکس ناموفق بود" }, { status: 500 });
    }

    const previous = locals.user.image;
    const db = getDb();

    try {
        const [updated] = await db.update(user).set({ image: url }).where(eq(user.id, locals.user.id)).returning({ id: user.id });

        if (!updated) throw new Error("user row missing");
    } catch (err) {
        console.error("avatar db update failed", err);
        await storage.remove(key).catch(() => {});
        return Response.json({ error: "ذخیره عکس ناموفق بود" }, { status: 500 });
    }

    const previousKey = previous ? avatarKeyFromUrl(previous) : null;
    if (previousKey && previousKey !== key) {
        try {
            await storage.remove(previousKey);
        } catch (err) {
            console.warn("removing previous avatar failed", err);
        }
    }

    return Response.json({ url });
};

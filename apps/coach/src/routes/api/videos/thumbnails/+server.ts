import { type RequestHandler } from "@sveltejs/kit";
import { coach, getDb } from "@fitness/db";
import { eq } from "drizzle-orm";
import {
    MAX_THUMBNAIL_BYTES,
    THUMBNAIL_MIME_TYPES,
    uploadThumbnailResponseSchema,
    type ThumbnailMimeType,
} from "@fitness/schema";
import { customThumbnailKey, VIDEO_PRESIGN_TTL, type ThumbnailExtension } from "@fitness/storage";
import { createVideoStorage } from "#lib/server/storage.ts";

const EXTENSION_BY_MIME: Record<ThumbnailMimeType, ThumbnailExtension> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
};

/** Sniff magic bytes so a renamed arbitrary file can never be stored as an image. */
function sniffImageMime(buffer: Buffer): ThumbnailMimeType | null {
    if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        return "image/jpeg";
    }
    if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
        return "image/png";
    }
    if (
        buffer.length >= 12 &&
        buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP"
    ) {
        return "image/webp";
    }
    return null;
}

/** Stores a coach-uploaded movement cover and returns its key plus a preview URL. */
export const POST: RequestHandler = async ({ locals, request }) => {
    if (!locals.user) {
        return Response.json({ error: "لطفا ابتدا وارد سیستم شوید" }, { status: 401 });
    }

    const db = getDb();
    const [coachRow] = await db.select({ id: coach.id }).from(coach).where(eq(coach.id, locals.user.id)).limit(1);
    if (!coachRow) {
        return Response.json({ error: "این حساب مربی نیست" }, { status: 403 });
    }

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
        return Response.json({ error: "تصویری انتخاب نشده است" }, { status: 400 });
    }
    if (file.size === 0) {
        return Response.json({ error: "فایل تصویر خالی است" }, { status: 400 });
    }
    if (file.size > MAX_THUMBNAIL_BYTES) {
        return Response.json(
            {
                error: `حجم تصویر باید کمتر از ${Math.round(MAX_THUMBNAIL_BYTES / 1024 / 1024)} مگابایت باشد`,
            },
            { status: 400 },
        );
    }

    // The uploaded filename and declared MIME type are untrusted; the bytes decide.
    const buffer = Buffer.from(await file.arrayBuffer());
    const mimeType = sniffImageMime(buffer);
    if (!mimeType || !THUMBNAIL_MIME_TYPES.includes(mimeType)) {
        return Response.json({ error: "فقط تصویر JPG، PNG یا WebP مجاز است" }, { status: 400 });
    }

    const storage = createVideoStorage();
    const key = customThumbnailKey(EXTENSION_BY_MIME[mimeType]);
    await storage.putObject(storage.bucketReady, key, buffer, mimeType);
    const url = await storage.presignGet(key, VIDEO_PRESIGN_TTL);

    return Response.json(uploadThumbnailResponseSchema.parse({ key, url }));
};

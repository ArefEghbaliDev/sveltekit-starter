import { randomUUID } from "node:crypto";
import { type RequestHandler } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import { getDb, trainee } from "@fitness/db";
import { VIDEO_PRESIGN_TTL } from "@fitness/storage";
import { createVideoStorage } from "#lib/server/storage.ts";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_AUDIO_BYTES = 10 * 1024 * 1024;

type ImageMime = "image/jpeg" | "image/png" | "image/webp";
type AudioMime = "audio/webm" | "audio/ogg" | "audio/mpeg";

const IMAGE_EXT: Record<ImageMime, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
};

const AUDIO_EXT: Record<AudioMime, string> = {
    "audio/webm": "webm",
    "audio/ogg": "ogg",
    "audio/mpeg": "mp3",
};

/** Sniff magic bytes so a renamed arbitrary file can never be stored as media. */
function sniffImageMime(buffer: Buffer): ImageMime | null {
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

/** Detect the container of a recorded audio blob (MediaRecorder output). */
function sniffAudioMime(buffer: Buffer): AudioMime | null {
    // WebM / Matroska: EBML header
    if (buffer.length >= 4 && buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) {
        return "audio/webm";
    }
    // Ogg container
    if (buffer.length >= 4 && buffer.subarray(0, 4).toString("ascii") === "OggS") {
        return "audio/ogg";
    }
    // MPEG audio: ID3 tag or frame sync
    if (buffer.length >= 3 && buffer.subarray(0, 3).toString("ascii") === "ID3") {
        return "audio/mpeg";
    }
    if (buffer.length >= 2 && buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0) {
        return "audio/mpeg";
    }
    return null;
}

export const POST: RequestHandler = async ({ locals, request }) => {
    if (!locals.user) {
        return Response.json({ error: "لطفا ابتدا وارد سیستم شوید" }, { status: 401 });
    }

    const [traineeRow] = await getDb()
        .select({ coachId: trainee.coachId })
        .from(trainee)
        .where(eq(trainee.id, locals.user.id))
        .limit(1);

    if (!traineeRow) {
        return Response.json({ error: "حساب ورزشکار پیدا نشد" }, { status: 403 });
    }
    if (!traineeRow.coachId) {
        return Response.json({ error: "برای ارسال درخواست باید مربی داشته باشی" }, { status: 403 });
    }

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
        return Response.json({ error: "فایلی انتخاب نشده است" }, { status: 400 });
    }
    if (file.size === 0) {
        return Response.json({ error: "فایل خالی است" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    const imageMime = sniffImageMime(buffer);
    if (imageMime) {
        if (file.size > MAX_IMAGE_BYTES) {
            return Response.json({ error: "حجم هر عکس باید کمتر از ۵ مگابایت باشد" }, { status: 400 });
        }
        return store(buffer, imageMime, IMAGE_EXT[imageMime], "image");
    }

    const audioMime = sniffAudioMime(buffer);
    if (audioMime) {
        if (file.size > MAX_AUDIO_BYTES) {
            return Response.json({ error: "حجم وویس باید کمتر از ۱۰ مگابایت باشد" }, { status: 400 });
        }
        return store(buffer, audioMime, AUDIO_EXT[audioMime], "audio");
    }

    return Response.json({ error: "فقط عکس یا وویس مجاز است" }, { status: 400 });
};

async function store(buffer: Buffer, contentType: string, extension: string, kind: "image" | "audio") {
    const storage = createVideoStorage();
    const key = `plan-requests/${randomUUID()}.${extension}`;
    await storage.putObject(storage.bucketOriginal, key, buffer, contentType);
    const url = await storage.presignGet(key, VIDEO_PRESIGN_TTL, storage.bucketOriginal);
    return Response.json({ key, url, kind });
}

import { type RequestHandler } from "@sveltejs/kit";
import { createVideoStorage } from "#lib/server/storage.ts";

const AVATAR_FILE_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i;

/** Redirects to a presigned GET URL for an avatar object. */
export const GET: RequestHandler = async ({ locals, params }) => {
    if (!locals.user) {
        return Response.json({ error: "لطفا ابتدا وارد سیستم شوید" }, { status: 401 });
    }

    const file = params.file;
    if (!file || !AVATAR_FILE_RE.test(file)) {
        return Response.json({ error: "عکس نامعتبر است" }, { status: 400 });
    }

    const storage = createVideoStorage();
    let target: string;

    try {
        target = await storage.presignGet(`avatars/${file}`);
    } catch (err) {
        console.error("avatar presign failed", err);
        return Response.json({ error: "عکس پیدا نشد" }, { status: 404 });
    }

    return new Response(null, {
        status: 302,
        headers: {
            location: target,
            "cache-control": "private, max-age=300",
        },
    });
};

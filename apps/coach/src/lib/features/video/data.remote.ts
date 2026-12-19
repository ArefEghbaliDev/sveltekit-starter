import { command, getRequestEvent, query } from "$app/server";
import { error } from "@sveltejs/kit";
import { coach, getDb, publicVideo, schema } from "@fitness/db";
import { asc, count, eq, ilike } from "drizzle-orm";
import {
    getPublicVideosPayloadSchema,
    presignVideoRequestSchema,
    presignVideoResponseSchema,
    type APIResponse,
    type PresignVideoResponse,
    type PublicVideo,
} from "@fitness/schema";
import { createVideoStorage } from "#lib/server/storage.ts";
import { assertActiveSubscription } from "#lib/server/subscription-access.ts";

const PUBLIC_VIDEOS_PAGE_SIZE = 20;

/** Searchable, paginated list of ready-made library videos for the movement picker. */
export const getPublicVideos = query(
    getPublicVideosPayloadSchema,
    async ({ search, page }): Promise<APIResponse<PublicVideo[]>> => {
        const { locals } = getRequestEvent();

        assertActiveSubscription(locals);
        if (!locals.user) error(401, "لطفا ابتدا وارد سیستم شوید");

        const db = getDb();
        const safePage = Math.max(1, page);
        const term = search?.trim();
        const where = term ? ilike(publicVideo.name, `%${term}%`) : undefined;

        const [rows, [{ total }]] = await Promise.all([
            db
                .select({
                    id: publicVideo.id,
                    name: publicVideo.name,
                    durationSec: publicVideo.durationSec,
                    videoKey: publicVideo.videoKey,
                    thumbKey: publicVideo.thumbKey,
                })
                .from(publicVideo)
                .where(where)
                .orderBy(asc(publicVideo.name), asc(publicVideo.id))
                .limit(PUBLIC_VIDEOS_PAGE_SIZE)
                .offset((safePage - 1) * PUBLIC_VIDEOS_PAGE_SIZE),
            db.select({ total: count() }).from(publicVideo).where(where),
        ]);

        const storage = createVideoStorage();
        const data = await Promise.all(
            rows.map(async (row) => ({
                id: row.id,
                name: row.name,
                durationSec: row.durationSec,
                thumbnailUrl: await storage.presignGet(row.thumbKey),
                videoUrl: await storage.presignGet(row.videoKey),
            })),
        );

        return {
            data,
            pagination: {
                page: safePage,
                limit: PUBLIC_VIDEOS_PAGE_SIZE,
                total,
                totalPages: Math.ceil(total / PUBLIC_VIDEOS_PAGE_SIZE),
                hasNextPage: safePage * PUBLIC_VIDEOS_PAGE_SIZE < total,
                hasPrevPage: safePage > 1,
            },
        };
    },
);

/** Creates the video row and a presigned POST for a direct Garage upload. */
export const presignVideoUpload = command(
    presignVideoRequestSchema,
    async ({ movementId, mimeType, extension }): Promise<PresignVideoResponse> => {
        const { locals } = getRequestEvent();

        assertActiveSubscription(locals);
        if (!locals.user) error(401, "لطفا ابتدا وارد سیستم شوید");

        const db = getDb();

        // Every video belongs to a coach; a trainee session must not reach this.
        const [coachRow] = await db.select({ id: coach.id }).from(coach).where(eq(coach.id, locals.user.id)).limit(1);
        if (!coachRow) {
            console.warn(`presignVideoUpload: no coach row for user ${locals.user.id}`);
            error(403, "این حساب مربی نیست");
        }

        const videoId = crypto.randomUUID();
        const storage = createVideoStorage();
        const { url, fields, key } = await storage.presignPostPut(videoId, extension, mimeType);

        await db.insert(schema.video).values({
            id: videoId,
            coachId: locals.user.id,
            movementId: movementId ?? null,
            status: "pending",
            originalKey: key,
        });

        return presignVideoResponseSchema.parse({ videoId, url, fields, key });
    },
);

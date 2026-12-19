import { command, getRequestEvent, query } from "$app/server";
import { error } from "@sveltejs/kit";
import z from "zod/v4";
import {
    movementMutationSchema,
    queryGetMovementsSchema,
    resolveMovementThumbnail,
    updateMovementSchema,
    type CoachMovement,
    type MovementVideoStatus,
} from "./types";
import { category, coach, getDb, movement, movementCategory, publicMovement, publicVideo, video } from "@fitness/db";
import { and, asc, count, desc, eq, ilike, inArray, type SQL } from "drizzle-orm";
import {
    type APIResponse,
    type Category,
    getPublicMovementsPayloadSchema,
    type Movement,
    type PublicMovement,
    type PublicVideo,
    usePublicMovementPayloadSchema,
} from "@fitness/schema";
import { createVideoStorage } from "#lib/server/storage.ts";
import { assertActiveSubscription } from "#lib/server/subscription-access.ts";
import { isPublicVideoKey } from "@fitness/storage";

export const getMovementsByCategory = query(
    queryGetMovementsSchema,
    async ({ limit = 10, page, category: categoryId, search }): Promise<APIResponse<Movement[]>> => {
        const { locals } = getRequestEvent();

        assertActiveSubscription(locals);
        if (!locals.user) error(401, "Unauthorized");

        const db = getDb();

        const safePage = Math.max(1, page);
        const safeLimit = Math.min(Math.max(1, limit), 100);
        const offset = (safePage - 1) * safeLimit;

        const filters: SQL[] = [eq(movement.coachId, locals.user.id)];

        if (categoryId !== "all") {
            filters.push(
                inArray(
                    movement.id,
                    db
                        .select({ id: movementCategory.movementId })
                        .from(movementCategory)
                        .where(eq(movementCategory.categoryId, categoryId)),
                ),
            );
        }

        const term = search?.trim();
        if (term) filters.push(ilike(movement.name, `%${term}%`));

        const where = and(...filters);

        const [rows, [{ total }]] = await Promise.all([
            db
                .select({
                    id: movement.id,
                    name: movement.name,
                    description: movement.description,
                    thumbnail: movement.thumbnail,
                    videoUrl: movement.videoUrl,
                    publicMovementId: movement.publicMovementId,
                    createdAt: movement.createdAt,
                })
                .from(movement)
                .where(where)
                .orderBy(asc(movement.name), asc(movement.id)) // stable ordering is important for pagination
                .limit(safeLimit)
                .offset(offset),

            db.select({ total: count() }).from(movement).where(where),
        ]);

        const movementIds = rows.map((row) => row.id);
        const categoryRows = movementIds.length
            ? await db
                  .select({
                      movementId: movementCategory.movementId,
                      id: category.id,
                      name: category.name,
                  })
                  .from(movementCategory)
                  .innerJoin(category, eq(category.id, movementCategory.categoryId))
                  .where(inArray(movementCategory.movementId, movementIds))
                  .orderBy(asc(category.name))
            : [];

        const categoriesByMovement = new Map<string, Category[]>();
        for (const row of categoryRows) {
            const categories = categoriesByMovement.get(row.movementId);
            const entry = { id: row.id, name: row.name };
            if (categories) categories.push(entry);
            else categoriesByMovement.set(row.movementId, [entry]);
        }

        const data: Movement[] = rows.map((row) => ({
            ...row,
            categories: categoriesByMovement.get(row.id) ?? [],
        }));

        return {
            data,
            pagination: {
                page: safePage,
                limit: safeLimit,
                total,
                totalPages: Math.ceil(total / safeLimit),
                hasNextPage: safePage * safeLimit < total,
                hasPrevPage: safePage > 1,
            },
        };
    },
);

export const getCategories = query(async () => {
    const { locals } = getRequestEvent();

    assertActiveSubscription(locals);
    const db = getDb();

    const result = await db.select().from(category).orderBy(desc(category.createdAt));

    return result;
});

const PUBLIC_MOVEMENTS_PAGE_SIZE = 20;

/** Searchable, paginated list of ready-made movements for the workout plan picker. */
export const getPublicMovements = query(
    getPublicMovementsPayloadSchema,
    async ({ search, categoryId, page }): Promise<APIResponse<PublicMovement[]>> => {
        const { locals } = getRequestEvent();

        assertActiveSubscription(locals);
        if (!locals.user) error(401, "لطفا ابتدا وارد سیستم شوید");

        const db = getDb();
        const safePage = Math.max(1, page);
        const filters: SQL[] = [];

        if (categoryId) filters.push(eq(publicMovement.categoryId, categoryId));

        const term = search?.trim();
        if (term) filters.push(ilike(publicMovement.name, `%${term}%`));

        const where = filters.length ? and(...filters) : undefined;

        const [rows, [{ total }]] = await Promise.all([
            db
                .select({
                    id: publicMovement.id,
                    number: publicMovement.number,
                    name: publicMovement.name,
                    categoryId: category.id,
                    categoryName: category.name,
                    durationSec: publicVideo.durationSec,
                    thumbKey: publicVideo.thumbKey,
                    materializedMovementId: movement.id,
                })
                .from(publicMovement)
                .innerJoin(publicVideo, eq(publicVideo.id, publicMovement.publicVideoId))
                .innerJoin(category, eq(category.id, publicMovement.categoryId))
                .leftJoin(movement, and(eq(movement.publicMovementId, publicMovement.id), eq(movement.coachId, locals.user.id)))
                .where(where)
                .orderBy(asc(publicMovement.number))
                .limit(PUBLIC_MOVEMENTS_PAGE_SIZE)
                .offset((safePage - 1) * PUBLIC_MOVEMENTS_PAGE_SIZE),

            db.select({ total: count() }).from(publicMovement).where(where),
        ]);

        const storage = createVideoStorage();
        const data = await Promise.all(
            rows.map(async (row) => ({
                id: row.id,
                number: row.number,
                name: row.name,
                category: { id: row.categoryId, name: row.categoryName },
                durationSec: row.durationSec,
                thumbnailUrl: await storage.presignGet(row.thumbKey),
                materializedMovementId: row.materializedMovementId,
            })),
        );

        return {
            data,
            pagination: {
                page: safePage,
                limit: PUBLIC_MOVEMENTS_PAGE_SIZE,
                total,
                totalPages: Math.ceil(total / PUBLIC_MOVEMENTS_PAGE_SIZE),
                hasNextPage: safePage * PUBLIC_MOVEMENTS_PAGE_SIZE < total,
                hasPrevPage: safePage > 1,
            },
        };
    },
);

/** Movements are coach-owned, so every mutation must verify the coach row exists. */
async function requireCoachId(): Promise<string> {
    const { locals } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!locals.user) error(401, "لطفا ابتدا وارد سیستم شوید");

    const db = getDb();
    const [coachRow] = await db.select({ id: coach.id }).from(coach).where(eq(coach.id, locals.user.id)).limit(1);

    if (!coachRow) error(403, "این حساب مربی نیست");

    return coachRow.id;
}

/** Copies a library movement into the coach's own library once and returns its id. */
export const usePublicMovement = command(usePublicMovementPayloadSchema, async ({ publicMovementId }) => {
    const coachId = await requireCoachId();
    const db = getDb();

    try {
        return await db.transaction(async (tx) => {
            const [existing] = await tx
                .select({ id: movement.id })
                .from(movement)
                .where(and(eq(movement.coachId, coachId), eq(movement.publicMovementId, publicMovementId)))
                .limit(1);
            if (existing) return existing;

            const [source] = await tx
                .select({
                    name: publicMovement.name,
                    categoryId: publicMovement.categoryId,
                    videoKey: publicVideo.videoKey,
                    thumbKey: publicVideo.thumbKey,
                })
                .from(publicMovement)
                .innerJoin(publicVideo, eq(publicVideo.id, publicMovement.publicVideoId))
                .where(eq(publicMovement.id, publicMovementId))
                .limit(1);

            if (!source) error(404, "حرکت کتابخانه پیدا نشد");

            const [row] = await tx
                .insert(movement)
                .values({
                    coachId,
                    publicMovementId,
                    name: source.name,
                    description: null,
                    videoUrl: source.videoKey,
                    thumbnail: source.thumbKey,
                })
                .returning({ id: movement.id });

            await tx.insert(movementCategory).values({ movementId: row.id, categoryId: source.categoryId });

            return row;
        });
    } catch (err) {
        // A double tap can hit the partial unique index; return the row that won.
        if (typeof err === "object" && err !== null && "code" in err && err.code === "23505") {
            const [existing] = await db
                .select({ id: movement.id })
                .from(movement)
                .where(and(eq(movement.coachId, coachId), eq(movement.publicMovementId, publicMovementId)))
                .limit(1);
            if (existing) return existing;
        }
        throw err;
    }
});

const uuidSchema = z.uuid();

/** Returns the video id prefix of an object key like `{videoId}/video.mp4`. */
function videoIdFromUrl(videoUrl: string | null): string | null {
    const id = videoUrl?.split("/")[0];
    return id && uuidSchema.safeParse(id).success ? id : null;
}

export const createMovement = command(movementMutationSchema, async (input) => {
    const coachId = await requireCoachId();
    const db = getDb();

    return db.transaction(async (tx) => {
        const publicRow = input.publicVideoId
            ? (
                  await tx
                      .select({ videoKey: publicVideo.videoKey, thumbKey: publicVideo.thumbKey })
                      .from(publicVideo)
                      .where(eq(publicVideo.id, input.publicVideoId))
                      .limit(1)
              )[0]
            : null;

        if (input.publicVideoId && !publicRow) error(400, "ویدیو کتابخانه پیدا نشد");

        const videoUrl = publicRow?.videoKey ?? input.videoUrl;
        if (!videoUrl) error(400, "ویدیو حرکت پیدا نشد");

        const [row] = await tx
            .insert(movement)
            .values({
                coachId,
                name: input.name,
                description: input.description?.trim() || null,
                thumbnail: publicRow?.thumbKey ?? resolveMovementThumbnail(videoUrl, input.thumbnail),
                videoUrl,
            })
            .returning({ id: movement.id });

        await tx.insert(movementCategory).values(input.categoryIds.map((categoryId) => ({ movementId: row.id, categoryId })));

        // Library videos have no upload row; only attach real uploads.
        if (!publicRow) {
            const videoId = videoIdFromUrl(videoUrl);
            if (!videoId) error(400, "ویدیو حرکت پیدا نشد");
            const [attached] = await tx
                .update(video)
                .set({ movementId: row.id })
                .where(and(eq(video.id, videoId), eq(video.coachId, coachId)))
                .returning({ id: video.id });
            if (!attached) error(400, "ویدیو حرکت پیدا نشد");
        }

        return { id: row.id };
    });
});

export const updateMovement = command(updateMovementSchema, async ({ id, ...input }) => {
    const coachId = await requireCoachId();
    const db = getDb();

    const { previousThumbnail, thumbnail } = await db.transaction(async (tx) => {
        const [existing] = await tx
            .select({ thumbnail: movement.thumbnail })
            .from(movement)
            .where(and(eq(movement.id, id), eq(movement.coachId, coachId)))
            .limit(1);

        if (!existing) error(404, "حرکت پیدا نشد");

        const publicRow = input.publicVideoId
            ? (
                  await tx
                      .select({ videoKey: publicVideo.videoKey, thumbKey: publicVideo.thumbKey })
                      .from(publicVideo)
                      .where(eq(publicVideo.id, input.publicVideoId))
                      .limit(1)
              )[0]
            : null;

        if (input.publicVideoId && !publicRow) error(400, "ویدیو کتابخانه پیدا نشد");

        const videoUrl = publicRow?.videoKey ?? input.videoUrl;
        if (!videoUrl) error(400, "ویدیو حرکت پیدا نشد");
        const thumbnail = publicRow?.thumbKey ?? resolveMovementThumbnail(videoUrl, input.thumbnail);

        await tx
            .update(movement)
            .set({
                name: input.name,
                description: input.description?.trim() || null,
                thumbnail,
                videoUrl,
            })
            .where(and(eq(movement.id, id), eq(movement.coachId, coachId)));

        await tx.delete(movementCategory).where(eq(movementCategory.movementId, id));
        await tx.insert(movementCategory).values(input.categoryIds.map((categoryId) => ({ movementId: id, categoryId })));

        // Keep only the current video attached to this movement.
        await tx
            .update(video)
            .set({ movementId: null })
            .where(and(eq(video.movementId, id), eq(video.coachId, coachId)));

        // Library videos have no upload row; only attach real uploads.
        if (!publicRow) {
            const videoId = videoIdFromUrl(videoUrl);
            if (!videoId) error(400, "ویدیو حرکت پیدا نشد");
            const [attached] = await tx
                .update(video)
                .set({ movementId: id })
                .where(and(eq(video.id, videoId), eq(video.coachId, coachId)))
                .returning({ id: video.id });
            if (!attached) error(400, "ویدیو حرکت پیدا نشد");
        }

        return { previousThumbnail: existing.thumbnail, thumbnail };
    });

    // Replaced custom covers are not referenced anymore; drop them after commit.
    if (previousThumbnail?.startsWith("thumbnails/") && previousThumbnail !== thumbnail) {
        try {
            await createVideoStorage().remove(previousThumbnail);
        } catch (err) {
            console.warn("removing replaced movement thumbnail failed", err);
        }
    }

    return { id };
});

export const getMovementById = query(uuidSchema, async (movementId): Promise<CoachMovement> => {
    const { locals } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();

    const [row] = await db
        .select({
            id: movement.id,
            name: movement.name,
            description: movement.description,
            thumbnail: movement.thumbnail,
            videoUrl: movement.videoUrl,
            publicMovementId: movement.publicMovementId,
            createdAt: movement.createdAt,
        })
        .from(movement)
        .where(and(eq(movement.id, movementId), eq(movement.coachId, locals.user.id)))
        .limit(1);

    if (!row) error(404, "حرکت پیدا نشد");

    const categories = await db
        .select({ id: category.id, name: category.name })
        .from(movementCategory)
        .innerJoin(category, eq(category.id, movementCategory.categoryId))
        .where(eq(movementCategory.movementId, movementId))
        .orderBy(asc(category.name));

    const publicVideoKey = row.videoUrl && isPublicVideoKey(row.videoUrl) ? row.videoUrl : null;
    let publicVideoData: PublicVideo | null = null;

    if (publicVideoKey) {
        const [publicRow] = await db
            .select({
                id: publicVideo.id,
                name: publicVideo.name,
                durationSec: publicVideo.durationSec,
                videoKey: publicVideo.videoKey,
                thumbKey: publicVideo.thumbKey,
            })
            .from(publicVideo)
            .where(eq(publicVideo.videoKey, publicVideoKey))
            .limit(1);

        if (publicRow) {
            const storage = createVideoStorage();
            const [thumbnailUrl, videoUrl] = await Promise.all([
                storage.presignGet(publicRow.thumbKey),
                storage.presignGet(publicRow.videoKey),
            ]);
            publicVideoData = {
                id: publicRow.id,
                name: publicRow.name,
                durationSec: publicRow.durationSec,
                thumbnailUrl,
                videoUrl,
            };
        }
    }

    let videoStatus: MovementVideoStatus | null = publicVideoData ? "ready" : null;
    if (!publicVideoData) {
        const videoId = row.videoUrl?.split("/")[0];
        if (videoId && uuidSchema.safeParse(videoId).success) {
            const [videoRow] = await db
                .select({ status: video.status })
                .from(video)
                .where(and(eq(video.id, videoId), eq(video.coachId, locals.user.id)))
                .limit(1);
            videoStatus = videoRow?.status ?? null;
        }
    }

    return { ...row, categories, videoStatus, publicVideo: publicVideoData };
});

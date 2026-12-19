import { form, getRequestEvent, query } from "$app/server";
import { error, invalid } from "@sveltejs/kit";
import { getDb, notifyChanged, planRequest, PLAN_REQUESTS_CHANGED_CHANNEL, trainee } from "@fitness/db";
import { and, desc, eq } from "drizzle-orm";
import { VIDEO_PRESIGN_TTL } from "@fitness/storage";
import { createVideoStorage } from "#lib/server/storage.ts";
import { requestPlanSchema, type PendingPlanRequest } from "./types.ts";

export const createPlanRequest = form(requestPlanSchema, async (data) => {
    const { locals } = getRequestEvent();

    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();

    const [traineeRow] = await db
        .select({ coachId: trainee.coachId })
        .from(trainee)
        .where(eq(trainee.id, locals.user.id))
        .limit(1);

    if (!traineeRow) error(404, "Trainee not found");
    if (!traineeRow.coachId) invalid("برای ثبت درخواست باید مربی داشته باشی");

    // A trainee may only have one open request at a time.
    const [existing] = await db
        .select({ id: planRequest.id })
        .from(planRequest)
        .where(and(eq(planRequest.traineeId, locals.user.id), eq(planRequest.status, "pending")))
        .limit(1);

    if (existing) invalid("همین حالا یک درخواست در انتظار داری");

    await db.insert(planRequest).values({
        coachId: traineeRow.coachId,
        traineeId: locals.user.id,
        type: data.type,
        notes: data.notes?.trim() || null,
        audio_note_url: data.audioKey || null,
        images: data.imageKeys ?? [],
    });

    // Best-effort: the request is already saved, so a notification failure must not fail it.
    try {
        await notifyChanged(PLAN_REQUESTS_CHANGED_CHANNEL, traineeRow.coachId);
    } catch (notifyError) {
        console.error("failed to notify coach about plan request", notifyError);
    }

    await getMyPlanRequest().refresh();
});

export const getMyPlanRequest = query(async (): Promise<PendingPlanRequest | null> => {
    const { locals } = getRequestEvent();

    if (!locals.user) error(401, "Unauthorized");

    const [row] = await getDb()
        .select()
        .from(planRequest)
        .where(and(eq(planRequest.traineeId, locals.user.id), eq(planRequest.status, "pending")))
        .orderBy(desc(planRequest.createdAt))
        .limit(1);

    if (!row) return null;

    const storage = createVideoStorage();

    const audioUrl = row.audio_note_url
        ? await storage.presignGet(row.audio_note_url, VIDEO_PRESIGN_TTL, storage.bucketOriginal)
        : null;

    const imageUrls = await Promise.all(
        (row.images ?? []).map((key) => storage.presignGet(key, VIDEO_PRESIGN_TTL, storage.bucketOriginal)),
    );

    return {
        id: row.id,
        type: row.type,
        notes: row.notes,
        audioUrl,
        imageUrls,
        createdAt: row.createdAt,
    };
});

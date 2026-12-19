import { error } from "@sveltejs/kit";
import { getRequestEvent } from "$app/server";
import { and, eq } from "drizzle-orm";
import z from "zod/v4";
import { getDb, planRequest, trainee, user } from "@fitness/db";
import { VIDEO_PRESIGN_TTL } from "@fitness/storage";
import { createVideoStorage } from "#lib/server/storage.ts";
import { assertActiveSubscription } from "#lib/server/subscription-access.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params }) => {
    const { locals } = getRequestEvent();

    assertActiveSubscription(locals);
    if (!locals.user) error(401, "Unauthorized");

    if (!z.uuid().safeParse(params.requestId).success) error(404, "درخواست پیدا نشد");

    const [row] = await getDb()
        .select({
            id: planRequest.id,
            traineeId: planRequest.traineeId,
            traineeName: user.name,
            type: planRequest.type,
            notes: planRequest.notes,
            audioNoteUrl: planRequest.audio_note_url,
            images: planRequest.images,
            status: planRequest.status,
            createdAt: planRequest.createdAt,
        })
        .from(planRequest)
        .innerJoin(trainee, eq(trainee.id, planRequest.traineeId))
        .innerJoin(user, eq(user.id, trainee.id))
        .where(and(eq(planRequest.id, params.requestId), eq(planRequest.coachId, locals.user.id)))
        .limit(1);

    if (!row) error(404, "درخواست پیدا نشد");

    const storage = createVideoStorage();

    const audioUrl = row.audioNoteUrl
        ? await storage.presignGet(row.audioNoteUrl, VIDEO_PRESIGN_TTL, storage.bucketOriginal)
        : null;

    const imageUrls = await Promise.all(
        (row.images ?? []).map((key) => storage.presignGet(key, VIDEO_PRESIGN_TTL, storage.bucketOriginal)),
    );

    return {
        request: {
            id: row.id,
            traineeId: row.traineeId,
            traineeName: row.traineeName,
            type: row.type,
            notes: row.notes,
            status: row.status,
            createdAt: row.createdAt,
        },
        audioUrl,
        imageUrls,
    };
};

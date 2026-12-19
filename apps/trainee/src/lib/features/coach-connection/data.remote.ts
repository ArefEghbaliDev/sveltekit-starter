import { command, getRequestEvent, query } from "$app/server";
import { error } from "@sveltejs/kit";
import { and, asc, desc, eq } from "drizzle-orm";
import {
    COACH_TRAINEE_REQUESTS_CHANGED_CHANNEL,
    coach,
    coachRankSubquery,
    coachTraineeRequest,
    disconnectTraineeFromCoach,
    getDb,
    notifyChanged,
    trainee,
    user,
} from "@fitness/db";
import type { CoachCard, MyCoach, MyCoachRequest } from "./types.ts";
import { findCoachByCodeSchema, getCoachesByCitySchema, submitCoachRequestSchema } from "./types.ts";

export const findCoachByCode = command(findCoachByCodeSchema, async ({ code }) => {
    const { locals } = getRequestEvent();

    if (!locals.user) error(401, "Unauthorized");

    if (code.length < 6) error(400, "Invalid code");

    const db = getDb();

    const [row] = await db
        .select({
            id: coach.id,
            name: user.name,
            image: user.image,
            city: coach.city,
            province: coach.province,
            description: coach.description,
        })
        .from(coach)
        .innerJoin(user, eq(user.id, coach.id))
        .where(eq(coach.code, code.toLowerCase()))
        .limit(1);

    if (!row) error(404, "مربی با این کد پیدا نشد");

    return row;
});

export const submitCoachRequest = command(submitCoachRequestSchema, async ({ coachId }) => {
    const { locals } = getRequestEvent();

    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();

    // The coach must exist.
    const [coachRow] = await db.select({ id: coach.id }).from(coach).where(eq(coach.id, coachId)).limit(1);

    if (!coachRow) error(404, "مربی پیدا نشد");

    // A trainee cannot connect to themselves.
    if (coachId === locals.user.id) error(400, "نمی‌توانید به خودتان وصل شوید");

    // Already connected to a coach.
    const [existing] = await db.select({ coachId: trainee.coachId }).from(trainee).where(eq(trainee.id, locals.user.id)).limit(1);

    if (existing?.coachId) error(409, "شما از قبل به یک مربی وصل هستید");

    // Already a pending request to this coach.
    const [pending] = await db
        .select({ id: coachTraineeRequest.id })
        .from(coachTraineeRequest)
        .where(
            and(
                eq(coachTraineeRequest.traineeId, locals.user.id),
                eq(coachTraineeRequest.coachId, coachId),
                eq(coachTraineeRequest.status, "pending"),
            ),
        )
        .limit(1);

    if (pending) error(409, "درخواست اتصال به این مربی قبلاً ارسال شده است");

    // A trainee can only have one pending connection request at a time.
    const [anyPending] = await db
        .select({ id: coachTraineeRequest.id })
        .from(coachTraineeRequest)
        .where(and(eq(coachTraineeRequest.traineeId, locals.user.id), eq(coachTraineeRequest.status, "pending")))
        .limit(1);

    if (anyPending) error(409, "همان حالا یک درخواست اتصال در انتظار دارید");

    await db.insert(coachTraineeRequest).values({
        coachId,
        traineeId: locals.user.id,
        status: "pending",
    });

    // Best-effort: the request is already saved, so a notification failure must not fail it.
    try {
        await notifyChanged(COACH_TRAINEE_REQUESTS_CHANGED_CHANNEL, coachId);
    } catch (notifyError) {
        console.error("failed to notify coach about trainee request", notifyError);
    }
});

export const disconnectFromCoachFn = command(async () => {
    const { locals } = getRequestEvent();

    if (!locals.user) error(401, "Unauthorized");

    const [row] = await getDb().select({ coachId: trainee.coachId }).from(trainee).where(eq(trainee.id, locals.user.id)).limit(1);

    if (!row?.coachId) error(400, "شما به مربی وصل نیستید");

    const disconnected = await disconnectTraineeFromCoach(getDb(), {
        traineeId: locals.user.id,
        coachId: row.coachId,
        endedReason: "trainee_left",
    });

    if (!disconnected) error(400, "شما به مربی وصل نیستید");

    return { success: true };
});

export const getMyCoachFn = query(async (): Promise<MyCoach | null> => {
    const { locals } = getRequestEvent();

    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();
    const coachRanks = coachRankSubquery(db);

    const [row] = await db
        .select({
            id: coach.id,
            name: user.name,
            image: user.image,
            city: coach.city,
            province: coach.province,
            description: coach.description,
            rank: coachRanks.rank,
            phoneNumber: user.phoneNumber,
            telegramUsername: coach.telegramUsername,
            whatsappPhone: coach.whatsappPhone,
        })
        .from(trainee)
        .innerJoin(coach, eq(coach.id, trainee.coachId))
        .innerJoin(user, eq(user.id, coach.id))
        .leftJoin(coachRanks, eq(coachRanks.coachId, coach.id))
        .where(eq(trainee.id, locals.user.id))
        .limit(1);

    return row ?? null;
});

export const getMyCoachRequest = query(async (): Promise<MyCoachRequest | null> => {
    const { locals } = getRequestEvent();

    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();

    const [row] = await db
        .select({
            id: coachTraineeRequest.id,
            coachId: coachTraineeRequest.coachId,
            status: coachTraineeRequest.status,
            createdAt: coachTraineeRequest.createdAt,
            coachName: user.name,
            coachImage: user.image,
            currentCoachId: trainee.coachId,
        })
        .from(coachTraineeRequest)
        .innerJoin(coach, eq(coach.id, coachTraineeRequest.coachId))
        .innerJoin(user, eq(user.id, coach.id))
        .innerJoin(trainee, eq(trainee.id, coachTraineeRequest.traineeId))
        .where(eq(coachTraineeRequest.traineeId, locals.user.id))
        .orderBy(desc(coachTraineeRequest.createdAt))
        .limit(1);

    if (!row) return null;

    // An accepted request for a coach the trainee is no longer connected to
    // (e.g. after a disconnect) is history, not their current request.
    if (row.status === "accepted" && row.currentCoachId !== row.coachId) return null;

    return {
        id: row.id,
        coachId: row.coachId,
        status: row.status as MyCoachRequest["status"],
        coachName: row.coachName,
        coachImage: row.coachImage ?? null,
        createdAt: row.createdAt,
    };
});

export const getCoachesByCity = query(getCoachesByCitySchema, async ({ city }): Promise<CoachCard[]> => {
    const { locals } = getRequestEvent();

    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();
    const coachRanks = coachRankSubquery(db);

    // Only show onboarded coaches, best ranked first.
    const rows = await db
        .select({
            id: coach.id,
            name: user.name,
            image: user.image,
            city: coach.city,
            province: coach.province,
            description: coach.description,
            rank: coachRanks.rank,
        })
        .from(coach)
        .innerJoin(user, eq(user.id, coach.id))
        .leftJoin(coachRanks, eq(coachRanks.coachId, coach.id))
        .where(city ? and(eq(coach.is_onboarded, true), eq(coach.city, city)) : eq(coach.is_onboarded, true))
        .orderBy(asc(coachRanks.rank), desc(coach.createdAt));

    return rows;
});

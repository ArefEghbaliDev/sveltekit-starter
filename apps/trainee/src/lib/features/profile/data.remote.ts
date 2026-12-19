import { form, getRequestEvent, query } from "$app/server";
import { error, invalid } from "@sveltejs/kit";
import { coachRankSubquery, getDb, trainee, user } from "@fitness/db";
import { eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { parseMeasurement, traineeProfileUpdateSchema, type TraineeProfile } from "./types.ts";

export const getTraineeProfileFn = query(async (): Promise<TraineeProfile> => {
    const { locals } = getRequestEvent();

    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();
    const coachUser = alias(user, "coach_user");
    const coachRanks = coachRankSubquery(db);

    const [traineeRow] = await db
        .select({
            name: user.name,
            image: user.image,
            phoneNumber: user.phoneNumber,
            height: trainee.height,
            weight: trainee.weight,
            province: trainee.province,
            city: trainee.city,
            createdAt: trainee.createdAt,
            coachName: coachUser.name,
            coachImage: coachUser.image,
            coachRank: coachRanks.rank,
        })
        .from(trainee)
        .innerJoin(user, eq(user.id, trainee.id))
        .leftJoin(coachUser, eq(coachUser.id, trainee.coachId))
        .leftJoin(coachRanks, eq(coachRanks.coachId, trainee.coachId))
        .where(eq(trainee.id, locals.user.id));

    if (!traineeRow) error(404, "Trainee not found");

    return {
        name: traineeRow.name,
        phoneNumber: traineeRow.phoneNumber,
        image: traineeRow.image,
        height: traineeRow.height,
        weight: traineeRow.weight,
        province: traineeRow.province,
        city: traineeRow.city,
        createdAt: traineeRow.createdAt,
        coach: traineeRow.coachName
            ? {
                  name: traineeRow.coachName,
                  image: traineeRow.coachImage,
                  rank: traineeRow.coachRank,
              }
            : null,
    };
});

export const updateTraineeProfile = form(traineeProfileUpdateSchema, async (data) => {
    const { locals } = getRequestEvent();

    if (!locals.user) error(401, "Unauthorized");

    const db = getDb();
    const traineeId = locals.user.id;
    const name = data.name.trim();
    const height = parseMeasurement(data.height);
    const weight = parseMeasurement(data.weight);

    const updated = await db.transaction(async (tx) => {
        const [traineeRow] = await tx
            .update(trainee)
            .set({ height, weight })
            .where(eq(trainee.id, traineeId))
            .returning({ id: trainee.id });

        if (!traineeRow) return false;

        await tx.update(user).set({ name }).where(eq(user.id, traineeId));

        return true;
    });

    if (!updated) invalid("پروفایل ورزشکار پیدا نشد");

    await getTraineeProfileFn().refresh();

    return { name, height, weight };
});

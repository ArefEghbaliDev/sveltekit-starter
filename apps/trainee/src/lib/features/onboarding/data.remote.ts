import { command, getRequestEvent } from "$app/server";
import { error } from "@sveltejs/kit";
import { and, eq } from "drizzle-orm";
import { getDb, trainee } from "@fitness/db";
import { traineeOnboardingSchema } from "@fitness/schema";

// Stores the trainee's body measurements and marks them as onboarded.
export const completeOnboarding = command(traineeOnboardingSchema, async ({ height, weight, experience, availability, goal }) => {
    const { locals } = getRequestEvent();

    if (!locals.user) error(401, "لطفا ابتدا وارد سیستم شوید");

    const db = getDb();

    const [updated] = await db
        .update(trainee)
        .set({
            height,
            weight,
            experience,
            availability,
            goal,
            is_onboarded: true,
        })
        .where(and(eq(trainee.id, locals.user.id), eq(trainee.is_onboarded, false)))
        .returning({ id: trainee.id });

    if (!updated) {
        const [traineeRow] = await db.select({ id: trainee.id }).from(trainee).where(eq(trainee.id, locals.user.id)).limit(1);

        if (!traineeRow) error(403, "این حساب ورزشکار نیست");

        error(409, "ثبت‌نام شما قبلاً تکمیل شده است");
    }

    return { id: updated.id };
});

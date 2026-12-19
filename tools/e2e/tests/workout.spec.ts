import { expect, test } from "@playwright/test";
import { createTestMovement, createTestWorkoutPlan } from "@fitness/db/testing";
import { loginViaApi } from "../fixtures/auth.ts";
import { db, orm, phoneNumber } from "../fixtures/db.ts";
import { gotoHydrated } from "../fixtures/navigation.ts";
import { seedUser } from "../fixtures/seed.ts";

async function seedWorkout(workerIndex: number) {
    const coachPhone = phoneNumber(workerIndex);
    const traineePhone = phoneNumber(workerIndex);
    const coach = await seedUser({ role: "coach", phoneNumber: coachPhone });
    const trainee = await seedUser({ role: "trainee", phoneNumber: traineePhone });

    await db().query("update trainee set coach_id = $1 where id = $2", [coach.id, trainee.id]);

    const first = await createTestMovement(orm(), coach.id, { name: "پرس سینه" });
    const second = await createTestMovement(orm(), coach.id, { name: "اسکات" });

    const { plan, sessions } = await createTestWorkoutPlan(orm(), {
        coachId: coach.id,
        traineeId: trainee.id,
        title: "برنامه قدرت",
        duration: 1,
        sessions: [
            {
                name: "جلسه اول",
                movements: [{ movementId: first.id }, { movementId: second.id }],
            },
        ],
    });

    return {
        traineePhone,
        plan,
        session: sessions[0].session,
        movements: sessions[0].movements,
    };
}

test("a trainee runs a full workout: start, pause, resume, complete", async ({ page, context }, testInfo) => {
    const seeded = await seedWorkout(testInfo.workerIndex);
    const [first, second] = seeded.movements;

    await loginViaApi(page, { phoneNumber: seeded.traineePhone, role: "trainee" });
    await gotoHydrated(page, "http://localhost:5175/workout");

    await expect(page.getByRole("heading", { name: "جلسه اول" })).toBeVisible();
    await page.getByRole("link", { name: /پرس سینه/ }).click();
    await expect(page).toHaveURL(new RegExp(`/workout/${first.id}`));

    // Start the first movement from the timer drawer.
    await page.getByRole("button", { name: "شروع حرکت" }).click();
    const drawer = page.getByRole("dialog");
    await drawer.getByRole("button", { name: "شروع حرکت" }).click();
    await expect(drawer.getByRole("timer")).toBeVisible();

    // Pause and resume.
    await drawer.getByRole("button", { name: "توقف حرکت" }).click();
    await expect(drawer.getByRole("button", { name: "ادامه حرکت" })).toBeVisible();
    await drawer.getByRole("button", { name: "ادامه حرکت" }).click();
    await expect(drawer.getByRole("button", { name: "توقف حرکت" })).toBeVisible();

    // A reload resumes the timer from the server clock, not from zero.
    await db().query("update plan_movement set started_at = now() - interval '65 seconds' where id = $1", [first.id]);
    await page.reload();
    await page.waitForLoadState("load");
    await page.waitForTimeout(1000);
    await page.getByRole("button", { name: "تایمر حرکت" }).click();
    await expect(page.getByRole("dialog").getByRole("timer")).toHaveText(/^01:/);
    await page.keyboard.press("Escape");

    // Closing and reopening the app keeps the workout in progress.
    const reopened = await context.newPage();
    await gotoHydrated(reopened, `http://localhost:5175/workout/${first.id}`);
    await expect(reopened.getByRole("button", { name: "تایمر حرکت" })).toBeVisible();
    await reopened.getByRole("button", { name: "تایمر حرکت" }).click();
    await expect(reopened.getByRole("dialog").getByRole("timer")).toHaveText(/^01:/);

    // Finish the first movement and move on to the next one.
    await reopened.getByRole("dialog").getByRole("button", { name: "پایان حرکت" }).click();
    await expect(reopened.getByText("حرکت تکمیل شد")).toBeVisible();
    await reopened.getByRole("dialog").getByRole("button", { name: "حرکت بعدی" }).click();
    await expect(reopened).toHaveURL(new RegExp(`/workout/${second.id}`));

    // Complete the last movement; the one-session plan is then finished.
    await reopened.keyboard.press("Escape");
    await reopened.getByRole("button", { name: "شروع حرکت" }).first().click();
    await reopened.getByRole("dialog").getByRole("button", { name: "شروع حرکت" }).click();
    await reopened.getByRole("dialog").getByRole("button", { name: "پایان حرکت" }).click();
    await expect(reopened.getByText("جلسه تکمیل شد")).toBeVisible();
    await reopened.getByRole("dialog").getByRole("button", { name: "مشاهده پایان برنامه" }).click();

    await expect(reopened).toHaveURL("http://localhost:5175/workout/complete");
    await expect(reopened.getByText("برنامه تکمیل شد")).toBeVisible();
    await expect(reopened.getByRole("heading", { name: "برنامه قدرت" })).toBeVisible();
});

import { expect, test } from "@playwright/test";
import { loginViaApi } from "../fixtures/auth.ts";
import { db, phoneNumber } from "../fixtures/db.ts";
import { clickUntilVisible, gotoHydrated } from "../fixtures/navigation.ts";
import { seedUser } from "../fixtures/seed.ts";

test("a coach removes a trainee from the trainee profile", async ({ page }, testInfo) => {
    const coachPhone = phoneNumber(testInfo.workerIndex);
    const traineePhone = phoneNumber(testInfo.workerIndex);
    const coach = await seedUser({ role: "coach", phoneNumber: coachPhone });
    const trainee = await seedUser({
        role: "trainee",
        phoneNumber: traineePhone,
        coachId: coach.id,
    });

    await loginViaApi(page, { phoneNumber: coachPhone, role: "coach" });
    await gotoHydrated(page, `http://localhost:5174/trainees/${trainee.id}`);

    await page.locator("button.absolute.left-28").click();
    await page.getByRole("button", { name: "تایید و قطع ارتباط" }).click();

    await expect(page).toHaveURL("http://localhost:5174/trainees");
    await expect
        .poll(async () => {
            const { rows } = await db().query<{ coach_id: string | null }>("select coach_id from trainee where id = $1", [
                trainee.id,
            ]);
            return rows[0].coach_id;
        })
        .toBeNull();
});

test("a trainee disconnects from their coach on the coach page", async ({ page }, testInfo) => {
    const coachPhone = phoneNumber(testInfo.workerIndex);
    const traineePhone = phoneNumber(testInfo.workerIndex);
    const coach = await seedUser({ role: "coach", phoneNumber: coachPhone });
    const trainee = await seedUser({
        role: "trainee",
        phoneNumber: traineePhone,
        coachId: coach.id,
    });

    await loginViaApi(page, { phoneNumber: traineePhone, role: "trainee" });
    await gotoHydrated(page, "http://localhost:5175/coach");

    await page.getByRole("button", { name: "قطع ارتباط با مربی" }).click();
    await page.getByRole("button", { name: "تایید و قطع ارتباط" }).click();

    await expect(page.getByText("هنوز به مربی وصل نشدی")).toBeVisible();
    await expect
        .poll(async () => {
            const { rows } = await db().query<{ coach_id: string | null }>("select coach_id from trainee where id = $1", [
                trainee.id,
            ]);
            return rows[0].coach_id;
        })
        .toBeNull();
});

test("a suspended trainee disconnects from their coach on the ban page", async ({ page }, testInfo) => {
    const coachPhone = phoneNumber(testInfo.workerIndex);
    const traineePhone = phoneNumber(testInfo.workerIndex);
    const coach = await seedUser({ role: "coach", phoneNumber: coachPhone });
    const trainee = await seedUser({
        role: "trainee",
        phoneNumber: traineePhone,
        coachId: coach.id,
        suspended: true,
        suspensionReason: "دلیل مسدودسازی تستی",
    });

    await loginViaApi(page, { phoneNumber: traineePhone, role: "trainee" });
    await gotoHydrated(page, "http://localhost:5175/");

    await expect(page).toHaveURL("http://localhost:5175/ban");

    await clickUntilVisible(
        page.getByRole("button", { name: "قطع ارتباط با مربی" }),
        page.getByRole("button", { name: "تایید و قطع ارتباط" }),
    );
    await page.getByRole("button", { name: "تایید و قطع ارتباط" }).click();

    await expect(page).not.toHaveURL(/\/ban/);
    await expect
        .poll(async () => {
            const { rows } = await db().query<{ coach_id: string | null; is_suspended: boolean }>(
                "select coach_id, is_suspended from trainee where id = $1",
                [trainee.id],
            );
            return rows[0];
        })
        .toEqual({ coach_id: null, is_suspended: false });
});

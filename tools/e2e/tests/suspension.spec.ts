import { expect, test } from "@playwright/test";
import { loginViaApi } from "../fixtures/auth.ts";
import { db, phoneNumber } from "../fixtures/db.ts";
import { clickUntilVisible, gotoHydrated } from "../fixtures/navigation.ts";
import { seedUser } from "../fixtures/seed.ts";

test("a coach suspends and unbans a trainee from the trainee profile", async ({ page }, testInfo) => {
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

    await clickUntilVisible(page.locator("button.absolute.left-16"), page.getByPlaceholder("عدم پرداخت"));
    await page.getByPlaceholder("عدم پرداخت").fill("عدم پرداخت شهریه ماه جاری توسط ورزشکار");
    await page.getByRole("button", { name: "تایید و تعلیق" }).click();

    await expect
        .poll(async () => {
            const { rows } = await db().query<{ is_suspended: boolean }>("select is_suspended from trainee where id = $1", [
                trainee.id,
            ]);
            return rows[0].is_suspended;
        })
        .toBe(true);

    await clickUntilVisible(page.locator("button.absolute.left-4"), page.getByRole("button", { name: "رفع ممنوعیت" }));
    await page.getByRole("button", { name: "رفع ممنوعیت" }).click();

    await expect
        .poll(async () => {
            const { rows } = await db().query<{ is_suspended: boolean; suspension_reason: string }>(
                "select is_suspended, suspension_reason from trainee where id = $1",
                [trainee.id],
            );
            return rows[0];
        })
        .toEqual({ is_suspended: false, suspension_reason: null });
});

test("a suspended trainee is locked to the ban page", async ({ page }, testInfo) => {
    const phone = phoneNumber(testInfo.workerIndex);
    const reason = "دلیل مسدودسازی تستی";
    const trainee = await seedUser({
        role: "trainee",
        phoneNumber: phone,
        suspended: true,
        suspensionReason: reason,
    });

    await loginViaApi(page, { phoneNumber: phone, role: "trainee" });
    await gotoHydrated(page, "http://localhost:5175/");

    await expect(page).toHaveURL("http://localhost:5175/ban");
    await expect(page.getByText(reason)).toBeVisible();

    // Remote function calls are blocked with 403 while suspended.
    const remote = await page.request.get("http://localhost:5175/_app/remote/anything");
    expect(remote.status()).toBe(403);

    // Lifting the suspension restores access.
    await db().query("update trainee set is_suspended = false, suspension_reason = null where id = $1", [trainee.id]);
    await gotoHydrated(page, "http://localhost:5175/");
    await expect(page).not.toHaveURL(/\/ban/);
});

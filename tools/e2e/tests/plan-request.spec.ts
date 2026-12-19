import { expect, test } from "@playwright/test";
import { createTestMovement } from "@fitness/db/testing";
import { loginViaApi } from "../fixtures/auth.ts";
import { db, orm, phoneNumber } from "../fixtures/db.ts";
import { clickUntilVisible, gotoHydrated } from "../fixtures/navigation.ts";
import { seedUser } from "../fixtures/seed.ts";

async function seedCoachAndTrainee(workerIndex: number) {
    const coachPhone = phoneNumber(workerIndex);
    const traineePhone = phoneNumber(workerIndex);
    const coach = await seedUser({ role: "coach", phoneNumber: coachPhone });
    const trainee = await seedUser({
        role: "trainee",
        phoneNumber: traineePhone,
        coachId: coach.id,
        name: "ورزشکار سارا",
    });
    const movement = await createTestMovement(orm(), coach.id, { name: "پرس سینه" });

    return { coach, trainee, movement, coachPhone, traineePhone };
}

test("a requested plan is built by the coach and shows up for the trainee", async ({ page, context }, testInfo) => {
    const { trainee, movement, coachPhone, traineePhone } = await seedCoachAndTrainee(testInfo.workerIndex);

    // Trainee requests a workout plan.
    await loginViaApi(page, { phoneNumber: traineePhone, role: "trainee" });
    await gotoHydrated(page, "http://localhost:5175/request-plan");
    await page.getByText("تمرینی", { exact: true }).click();
    await page.locator("#request-notes").fill("می‌خواهم برنامه‌ای برای قدرتنمایی و حجم سینه و پشت بازو داشته باشم");
    await page.getByRole("button", { name: "ارسال درخواست" }).click();
    await expect(page.getByText("درخواستت ثبت شد")).toBeVisible();

    // Coach reviews the request and opens the composer from it.
    await context.clearCookies();
    await loginViaApi(page, { phoneNumber: coachPhone, role: "coach" });
    await gotoHydrated(page, "http://localhost:5174/plan-requests");
    await expect(page.getByText("ورزشکار سارا")).toBeVisible();
    await page.getByText("ورزشکار سارا").click();
    await page.getByRole("button", { name: "ساخت برنامه برای این درخواست" }).click();

    // Step 1: the trainee comes preselected from the request link.
    await clickUntilVisible(page.getByRole("button", { name: "ادامه" }), page.getByPlaceholder("کات ۸ هفته‌ای"));

    // Step 2: plan info.
    await page.getByPlaceholder("کات ۸ هفته‌ای").fill("برنامه قدرت سینه");
    await page.getByPlaceholder("۸", { exact: true }).fill("1");
    await page.getByRole("button", { name: "ادامه" }).click();

    // Step 3: add a session movement and finish.
    await page.getByRole("button", { name: "افزودن حرکت" }).click();
    await clickUntilVisible(
        page.getByRole("button", { name: movement.name }).last(),
        page.getByRole("button", { name: "انتخاب حرکت ها" }),
    );
    await page.getByRole("button", { name: movement.name }).last().click();
    await page.getByRole("button", { name: "انتخاب حرکت ها" }).click();
    await page.getByRole("button", { name: "تکمیل برنامه" }).click();

    await expect(page).toHaveURL(/http:\/\/localhost:5174\/plans\/[0-9a-f-]+$/);
    await expect(page.getByText("برنامه قدرت سینه").first()).toBeVisible();

    // The request is consumed.
    const { rows: requests } = await db().query("select id from plan_request where trainee_id = $1", [trainee.id]);
    expect(requests).toEqual([]);

    // The trainee sees the assigned plan.
    await context.clearCookies();
    await loginViaApi(page, { phoneNumber: traineePhone, role: "trainee" });
    await gotoHydrated(page, "http://localhost:5175/plan");
    await expect(page.getByRole("heading", { name: "برنامه قدرت سینه" })).toBeVisible();
});

test("a coach assigns a plan directly without a request", async ({ page }, testInfo) => {
    const { coach, coachPhone, trainee } = await seedCoachAndTrainee(testInfo.workerIndex);
    const movement = await createTestMovement(orm(), coach.id, { name: "اسکات" });

    await loginViaApi(page, { phoneNumber: coachPhone, role: "coach" });
    await gotoHydrated(page, "http://localhost:5174/plans/create");

    await clickUntilVisible(
        page.getByRole("button", { name: "انتخاب ورزشکار" }),
        page.getByRole("button", { name: trainee.name }).last(),
    );
    await page.getByRole("button", { name: trainee.name }).last().click();
    await page.keyboard.press("Escape");
    await clickUntilVisible(page.getByRole("button", { name: "ادامه" }), page.getByPlaceholder("کات ۸ هفته‌ای"));

    await page.getByPlaceholder("کات ۸ هفته‌ای").fill("برنامه پای مستقیم");
    await page.getByPlaceholder("۸", { exact: true }).fill("1");
    await page.getByRole("button", { name: "ادامه" }).click();

    await page.getByRole("button", { name: "افزودن حرکت" }).click();
    await clickUntilVisible(
        page.getByRole("button", { name: movement.name }).last(),
        page.getByRole("button", { name: "انتخاب حرکت ها" }),
    );
    await page.getByRole("button", { name: movement.name }).last().click();
    await page.getByRole("button", { name: "انتخاب حرکت ها" }).click();
    await page.getByRole("button", { name: "تکمیل برنامه" }).click();
    await page.waitForTimeout(2000);

    await expect(page).toHaveURL(/http:\/\/localhost:5174\/plans\/[0-9a-f-]+$/);
    await expect(page.getByText("برنامه پای مستقیم").first()).toBeVisible();
});

test("a trainee can request a diet plan and the coach sees it", async ({ page, context }, testInfo) => {
    const { coachPhone, traineePhone } = await seedCoachAndTrainee(testInfo.workerIndex);

    await loginViaApi(page, { phoneNumber: traineePhone, role: "trainee" });
    await gotoHydrated(page, "http://localhost:5175/request-plan");
    await page.getByText("غذایی", { exact: true }).click();
    await page.locator("#request-notes").fill("برای کاهش وزن به یک رژیم غذایی با کالری کنترل‌شده نیاز دارم");
    await page.getByRole("button", { name: "ارسال درخواست" }).click();
    await expect(page.getByText("درخواستت ثبت شد")).toBeVisible();

    await context.clearCookies();
    await loginViaApi(page, { phoneNumber: coachPhone, role: "coach" });
    await gotoHydrated(page, "http://localhost:5174/plan-requests");

    await expect(page.getByText("ورزشکار سارا")).toBeVisible();
    await expect(page.getByText("برنامه غذایی")).toBeVisible();
});

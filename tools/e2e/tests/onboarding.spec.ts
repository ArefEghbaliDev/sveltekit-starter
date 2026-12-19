import { expect, test } from "@playwright/test";
import { loginViaApi } from "../fixtures/auth.ts";
import { gotoHydrated } from "../fixtures/navigation.ts";
import { db, phoneNumber } from "../fixtures/db.ts";
import { seedUser } from "../fixtures/seed.ts";

test("a trainee completes measurements onboarding and lands home", async ({ page }, testInfo) => {
    const phone = phoneNumber(testInfo.workerIndex);
    await seedUser({ role: "trainee", phoneNumber: phone, onboarded: false });

    await loginViaApi(page, { phoneNumber: phone, role: "trainee" });
    await gotoHydrated(page, "http://localhost:5175/");
    await expect(page).toHaveURL("http://localhost:5175/onboarding");

    await page.locator("#trainee-height").fill("178");
    await page.locator("#trainee-weight").fill("74");
    await page.locator("#trainee-experience").click();
    await page.getByRole("option", { name: "میانی" }).click();
    await page.locator("#trainee-availability").fill("عصرها بعد از ساعت ۱۸");
    await page.locator("#trainee-goal").fill("افزایش حجم عضلانی");
    await page.getByRole("button", { name: "ادامه" }).click();

    await expect(page.getByText(/کامل شد/)).toBeVisible();
    await page.getByRole("button", { name: "شروع" }).click();

    await expect(page).toHaveURL("http://localhost:5175/");
    await expect(page.getByRole("link", { name: "درخواست برنامه" })).toBeVisible();
});

test("an onboarded trainee is redirected away from onboarding", async ({ page }, testInfo) => {
    const phone = phoneNumber(testInfo.workerIndex);
    await seedUser({ role: "trainee", phoneNumber: phone, onboarded: true });

    await loginViaApi(page, { phoneNumber: phone, role: "trainee" });
    await gotoHydrated(page, "http://localhost:5175/onboarding");

    await expect(page).toHaveURL("http://localhost:5175/");
});

test("a coach completes onboarding and lands on the dashboard", async ({ page }, testInfo) => {
    const phone = phoneNumber(testInfo.workerIndex);
    const seeded = await seedUser({ role: "coach", phoneNumber: phone, onboarded: false });

    await loginViaApi(page, { phoneNumber: phone, role: "coach" });
    await gotoHydrated(page, "http://localhost:5174/");
    await expect(page).toHaveURL("http://localhost:5174/onboarding");

    const description = page.locator("#coach-description");
    const descriptionText = "مربی بدنسازی با ده سال تجربه در طراحی برنامه‌های حجم و چربی‌سوزی";

    // Hydration can land after the first fill and reset it, so fill, submit and
    // check the result together until the app is interactive.
    await expect(async () => {
        await description.fill(descriptionText);
        await page.getByRole("button", { name: "ادامه" }).click();
        await expect(page.getByText("۷ روز رایگان")).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 30_000 });

    await expect(async () => {
        await page.getByRole("button", { name: "ادامه" }).click();
        await expect(page.getByRole("button", { name: "تکمیل ثبت‌نام" })).toBeVisible({
            timeout: 2_000,
        });
    }).toPass({ timeout: 15_000 });

    await page.getByRole("button", { name: "تکمیل ثبت‌نام" }).click();

    await expect(page).toHaveURL("http://localhost:5174/");

    const { rows } = await db().query<{ is_onboarded: boolean }>("select is_onboarded from coach where id = $1", [seeded.id]);
    expect(rows[0].is_onboarded).toBe(true);
});

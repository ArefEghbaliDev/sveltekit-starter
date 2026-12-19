import { expect, test } from "@playwright/test";
import { fillSignupDetails, loginViaApi, loginViaUi, openSignup, signupViaUi, verifySignupOtp } from "../fixtures/auth.ts";
import { phoneNumber } from "../fixtures/db.ts";
import { latestOtp } from "../fixtures/otp.ts";
import { seedUser } from "../fixtures/seed.ts";

test("a trainee can sign up through the real OTP flow", async ({ page }, testInfo) => {
    const phone = phoneNumber(testInfo.workerIndex);

    await signupViaUi(page, { role: "trainee", phoneNumber: phone });

    await expect(page).toHaveURL("http://localhost:5175/onboarding");
});

test("a coach can sign up and lands on onboarding", async ({ page }, testInfo) => {
    const phone = phoneNumber(testInfo.workerIndex);

    await signupViaUi(page, { role: "coach", phoneNumber: phone });

    await expect(page).toHaveURL("http://localhost:5174/onboarding");
});

test("signing up with an existing phone number is rejected", async ({ page }, testInfo) => {
    const phone = phoneNumber(testInfo.workerIndex);
    await seedUser({ role: "trainee", phoneNumber: phone });

    await openSignup(page, "trainee");
    await fillSignupDetails(page, { role: "trainee", phoneNumber: phone });
    await page.getByRole("button", { name: "دریافت کد تأیید" }).click();

    await expect(page.getByText("این شماره موبایل قبلاً ثبت شده است")).toBeVisible();
});

test("a wrong OTP is rejected", async ({ page }, testInfo) => {
    const phone = phoneNumber(testInfo.workerIndex);

    await openSignup(page, "trainee");
    await fillSignupDetails(page, { role: "trainee", phoneNumber: phone });
    await verifySignupOtp(page, { phoneNumber: phone, code: "000000" });

    await expect(page.getByText("کد تأیید نادرست است")).toBeVisible();
});

test("the resend button is on cooldown right after sending an OTP", async ({ page }, testInfo) => {
    const phone = phoneNumber(testInfo.workerIndex);

    await openSignup(page, "trainee");
    await fillSignupDetails(page, { role: "trainee", phoneNumber: phone });
    await page.getByRole("button", { name: "دریافت کد تأیید" }).click();

    await expect(page.getByRole("button", { name: /ارسال مجدد در/ })).toBeDisabled();
});

test("a seeded trainee can sign in and lands in the trainee app", async ({ page }, testInfo) => {
    const phone = phoneNumber(testInfo.workerIndex);
    await seedUser({ role: "trainee", phoneNumber: phone });

    await loginViaUi(page, { phoneNumber: phone, role: "trainee" });

    await expect(page).toHaveURL("http://localhost:5175/");
});

test("a seeded coach can sign in and lands in the coach app", async ({ page }, testInfo) => {
    const phone = phoneNumber(testInfo.workerIndex);
    await seedUser({ role: "coach", phoneNumber: phone });

    await loginViaUi(page, { phoneNumber: phone, role: "coach" });

    await expect(page).toHaveURL("http://localhost:5174/");
});

test("a seeded coach can sign in through the auth API", async ({ page }, testInfo) => {
    const phone = phoneNumber(testInfo.workerIndex);
    await seedUser({ role: "coach", phoneNumber: phone });

    await loginViaApi(page, { phoneNumber: phone, role: "coach" });
    await page.goto("http://localhost:5174/");

    await expect(page).toHaveURL("http://localhost:5174/");
    await expect(page.getByText("ورزشکارهای بهتری بساز")).toBeVisible();
});

test("a wrong password shows the generic login error", async ({ page }, testInfo) => {
    const phone = phoneNumber(testInfo.workerIndex);
    await seedUser({ role: "trainee", phoneNumber: phone });

    await loginViaUi(page, {
        phoneNumber: phone,
        role: "trainee",
        password: "definitely-wrong",
    });

    // No session is created, so the app still redirects to the login page.
    await expect(page).toHaveURL("http://localhost:5173/login");
    await page.goto("http://localhost:5175/");
    await expect(page).toHaveURL(/http:\/\/localhost:5173\/login/);
});

test("resetting the password revokes old sessions and old credentials", async ({ page }, testInfo) => {
    const phone = phoneNumber(testInfo.workerIndex);
    const seeded = await seedUser({ role: "trainee", phoneNumber: phone });
    const newPassword = "BrandNewPass123!";

    // Create an existing session that the reset must revoke.
    await loginViaApi(page, { phoneNumber: phone, role: "trainee" });

    await page.goto("/login");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "ورود به حساب" }).click();
    await page.getByRole("button", { name: "رمز عبور را فراموش کرده‌اید؟" }).click();

    await page.locator("#reset_phone").fill(phone);
    await page.getByRole("button", { name: "دریافت کد تأیید" }).click();
    await page.locator("#reset_otp_code").fill(await latestOtp(phone));
    await page.getByRole("button", { name: "تأیید کد" }).click();
    await page.locator('input[type="password"]').fill(newPassword);
    await page.getByRole("button", { name: "تغییر رمز عبور" }).click();

    await expect(page.getByText("رمز عبورت تغییر کرد")).toBeVisible();

    // The old session is gone.
    await page.goto("http://localhost:5175/");
    await expect(page).toHaveURL(/http:\/\/localhost:5173\/login/);

    // The old password no longer works, the new one does.
    await loginViaUi(page, {
        phoneNumber: phone,
        role: "trainee",
        password: seeded.password,
    });
    await expect(page).toHaveURL("http://localhost:5173/login");

    await page.goto("/login");
    await page.waitForLoadState("networkidle");
    await loginViaUi(page, { phoneNumber: phone, password: newPassword });
    await expect(page).toHaveURL("http://localhost:5175/");
});

test("unauthenticated trainee access redirects to the landing login", async ({ page }) => {
    await page.goto("http://localhost:5175/");

    await expect(page).toHaveURL("http://localhost:5173/login");
});

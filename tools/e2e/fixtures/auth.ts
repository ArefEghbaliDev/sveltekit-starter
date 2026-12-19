import { expect, type Page } from "@playwright/test";
import { latestOtp } from "./otp.ts";
import { credentials, location, type Role } from "./users.ts";

type SignupOptions = {
    role: Role;
    phoneNumber: string;
    password?: string;
    firstName?: string;
    lastName?: string;
};

/** Opens the signup form and picks the account type. */
export async function openSignup(page: Page, role: Role): Promise<void> {
    await page.goto("/login");
    // Let the Svelte app hydrate before interacting; the dev server streams many modules.
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "ساخت حساب کاربری" }).click();
    await page.locator(`label[for="type_${role}"]`).click();
    await page.getByRole("button", { name: "ادامه" }).click();
}

/** Fills the signup details step (everything except the OTP). */
export async function fillSignupDetails(page: Page, options: SignupOptions): Promise<void> {
    const { role, phoneNumber } = options;
    const defaults = credentials[role];
    const password = options.password ?? defaults.password;

    const form = page
        .locator("form")
        .filter({ has: page.getByPlaceholder("09xxxxxxxxx") })
        .first();

    await form
        .locator('input[type="text"]')
        .nth(0)
        .fill(options.firstName ?? defaults.firstName);
    await form
        .locator('input[type="text"]')
        .nth(1)
        .fill(options.lastName ?? defaults.lastName);
    await form.locator('input[type="tel"]').fill(phoneNumber);
    await form.locator('input[type="password"]').fill(password);

    await page.getByRole("button", { name: "انتخاب استان" }).click();
    await page.getByRole("button", { name: location.province, exact: true }).last().click();
    await page.getByRole("button", { name: "انتخاب شهر" }).click();
    await page.getByRole("button", { name: location.city, exact: true }).last().click();
}

/** Requests an OTP, reads it from the stub and confirms the signup. */
export async function verifySignupOtp(page: Page, options: { phoneNumber: string; code?: string }): Promise<void> {
    await page.getByRole("button", { name: "دریافت کد تأیید" }).click();

    const otp = options.code ?? (await latestOtp(options.phoneNumber));
    await page.getByLabel("کد تأیید").fill(otp);
    await page.getByRole("button", { name: "تأیید و ساخت حساب" }).click();
}

/** Drives the real signup form on the landing app, including the OTP step. */
export async function signupViaUi(page: Page, options: SignupOptions): Promise<void> {
    await openSignup(page, options.role);
    await fillSignupDetails(page, options);
    await verifySignupOtp(page, { phoneNumber: options.phoneNumber });
}

export async function loginViaUi(page: Page, options: { phoneNumber: string; password?: string; role?: Role }): Promise<void> {
    const password = options.password ?? credentials[options.role ?? "trainee"].password;

    await page.goto("/login");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "ورود به حساب" }).click();
    await page.getByPlaceholder("09xxxxxxxxx").fill(options.phoneNumber);
    await page.locator('input[type="password"]').fill(password);
    // The visible fields feed hidden inputs used for the actual submission.
    await page.waitForFunction(() => {
        const inputs = [...document.querySelectorAll<HTMLInputElement>('form input[type="hidden"]')];
        return inputs.length >= 2 && inputs.every((input) => input.value.length > 0);
    });
    await page.getByRole("button", { name: "ورود به حساب" }).last().click();
}

/**
 * Signs in through better-auth's HTTP endpoint. The API request shares the
 * browser context's cookie jar, so the page is authenticated afterwards.
 */
export async function loginViaApi(page: Page, options: { phoneNumber: string; password?: string; role?: Role }): Promise<void> {
    const password = options.password ?? credentials[options.role ?? "trainee"].password;

    const response = await page.request.post("/api/auth/sign-in/phone-number", {
        data: { phoneNumber: options.phoneNumber, password, rememberMe: true },
        headers: { origin: "http://localhost:5173" },
    });

    expect(response.ok(), `login failed: ${response.status()} ${await response.text()}`).toBe(true);
}

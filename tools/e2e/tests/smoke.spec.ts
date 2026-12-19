import { expect, test } from "@playwright/test";

test("the landing login page renders", async ({ page }) => {
    await page.goto("/login");

    await expect(page.getByRole("button", { name: "ورود به حساب" }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "ساخت حساب کاربری" })).toBeVisible();
});

import type { Locator, Page } from "@playwright/test";

/**
 * Navigates and waits for the app to finish hydrating. The Vite dev server
 * streams modules after the HTML arrives, so clicking right after `goto` can
 * hit server-rendered markup before its handlers are attached.
 */
export async function gotoHydrated(page: Page, url: string): Promise<void> {
    await page.goto(url);
    await page.waitForLoadState("load");
    // The trainee and coach apps keep live-query streams open, so networkidle
    // never fires there. Hydration finishes shortly after load in dev.
    await page.waitForTimeout(1000);
}

/**
 * Clicks a trigger until its target appears. Dev-server hydration can finish
 * after the first click, which is otherwise silently swallowed.
 */
export async function clickUntilVisible(trigger: Locator, target: Locator, attempts = 5): Promise<void> {
    for (let attempt = 0; attempt < attempts; attempt += 1) {
        if (await target.isVisible().catch(() => false)) return;

        await trigger.click({ timeout: 5_000 }).catch(() => {});

        try {
            await target.waitFor({ state: "visible", timeout: 3_000 });
            return;
        } catch {
            // Not hydrated yet (or the click was swallowed) - try again.
        }
    }

    // Final wait so a real failure reports the missing target.
    await target.waitFor({ state: "visible" });
}

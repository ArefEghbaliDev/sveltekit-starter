import { expect, test } from "@playwright/test";
import { loginViaApi } from "../fixtures/auth.ts";
import { clickUntilVisible, gotoHydrated } from "../fixtures/navigation.ts";
import { db, phoneNumber } from "../fixtures/db.ts";
import { seedUser } from "../fixtures/seed.ts";

test("a trainee finds a coach by code and sends a connection request", async ({ page }, testInfo) => {
    const coachPhone = phoneNumber(testInfo.workerIndex);
    const traineePhone = phoneNumber(testInfo.workerIndex);
    const coach = await seedUser({ role: "coach", phoneNumber: coachPhone, name: "مربی علی" });
    const trainee = await seedUser({ role: "trainee", phoneNumber: traineePhone });

    await loginViaApi(page, { phoneNumber: traineePhone, role: "trainee" });
    await gotoHydrated(page, "http://localhost:5175/request-plan");
    await clickUntilVisible(page.getByRole("button", { name: "اضافه کردن مربی" }), page.getByPlaceholder("کد مربی را وارد کنید"));
    await page.getByPlaceholder("کد مربی را وارد کنید").fill(coach.coachCode!);
    await page.getByRole("button", { name: "ثبت کد" }).click();

    await expect(page.getByText("مربی علی").first()).toBeVisible();
    await page.getByRole("button", { name: "ارسال درخواست اتصال" }).click();
    await expect(page.getByText("درخواست ارسال شد")).toBeVisible();

    const { rows } = await db().query<{ status: string; coach_id: string }>(
        "select status, coach_id from coach_trainee_request where trainee_id = $1",
        [trainee.id],
    );
    expect(rows).toEqual([{ status: "pending", coach_id: coach.id }]);
});

test("an unknown coach code shows the not-found state", async ({ page }, testInfo) => {
    const phone = phoneNumber(testInfo.workerIndex);
    await seedUser({ role: "trainee", phoneNumber: phone });

    await loginViaApi(page, { phoneNumber: phone, role: "trainee" });
    await gotoHydrated(page, "http://localhost:5175/request-plan");
    await clickUntilVisible(page.getByRole("button", { name: "اضافه کردن مربی" }), page.getByPlaceholder("کد مربی را وارد کنید"));
    await page.getByPlaceholder("کد مربی را وارد کنید").fill("zzzzzz");
    await page.getByRole("button", { name: "ثبت کد" }).click();

    await expect(page.getByText("مربی یافت نشد")).toBeVisible();
});

test("a coach accepts a pending connection request", async ({ page }, testInfo) => {
    const coachPhone = phoneNumber(testInfo.workerIndex);
    const traineePhone = phoneNumber(testInfo.workerIndex);
    const coach = await seedUser({ role: "coach", phoneNumber: coachPhone });
    const trainee = await seedUser({
        role: "trainee",
        phoneNumber: traineePhone,
        name: "ورزشکار مهدی",
    });
    await db().query("insert into coach_trainee_request (coach_id, trainee_id, status) values ($1, $2, 'pending')", [
        coach.id,
        trainee.id,
    ]);

    await loginViaApi(page, { phoneNumber: coachPhone, role: "coach" });
    await gotoHydrated(page, "http://localhost:5174/trainees");
    await clickUntilVisible(page.getByRole("tab", { name: "درخواست‌ها" }), page.getByText("ورزشکار مهدی"));
    await page.getByRole("button", { name: "پذیرش" }).click();

    await expect
        .poll(async () => {
            const { rows } = await db().query<{ coach_id: string | null }>("select coach_id from trainee where id = $1", [
                trainee.id,
            ]);
            return rows[0].coach_id;
        })
        .toBe(coach.id);
});

test("a coach rejects a pending connection request", async ({ page }, testInfo) => {
    const coachPhone = phoneNumber(testInfo.workerIndex);
    const traineePhone = phoneNumber(testInfo.workerIndex);
    const coach = await seedUser({ role: "coach", phoneNumber: coachPhone });
    const trainee = await seedUser({ role: "trainee", phoneNumber: traineePhone });
    await db().query("insert into coach_trainee_request (coach_id, trainee_id, status) values ($1, $2, 'pending')", [
        coach.id,
        trainee.id,
    ]);

    await loginViaApi(page, { phoneNumber: coachPhone, role: "coach" });
    await gotoHydrated(page, "http://localhost:5174/trainees");
    await clickUntilVisible(page.getByRole("tab", { name: "درخواست‌ها" }), page.getByRole("button", { name: "رد" }));
    await page.getByRole("button", { name: "رد" }).click();

    await expect
        .poll(async () => {
            const { rows } = await db().query<{ status: string }>(
                "select status from coach_trainee_request where trainee_id = $1",
                [trainee.id],
            );
            return rows[0].status;
        })
        .toBe("rejected");
});

test("requesting a plan without a coach is blocked", async ({ page }, testInfo) => {
    const phone = phoneNumber(testInfo.workerIndex);
    await seedUser({ role: "trainee", phoneNumber: phone });

    await loginViaApi(page, { phoneNumber: phone, role: "trainee" });
    await gotoHydrated(page, "http://localhost:5175/request-plan");

    await expect(page.getByText("مربی نداری")).toBeVisible();
    await expect(page.getByRole("button", { name: "اضافه کردن مربی" })).toBeVisible();
});

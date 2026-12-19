import { describe, expect, it } from "vite-plus/test";
import { coachOnboardingSchema } from "./types.ts";

const telegram = coachOnboardingSchema.shape.telegramUsername;
const whatsapp = coachOnboardingSchema.shape.whatsappPhone;

describe("telegramUsername", () => {
    it.each(["", "   ", undefined])("treats %j as omitted", (value) => {
        expect(telegram.safeParse(value)).toMatchObject({ success: true, data: undefined });
    });

    it.each([
        ["@My_Coach1", "my_coach1"],
        ["MyCoach", "mycoach"],
        ["https://t.me/MyCoach", "mycoach"],
        ["http://telegram.me/my_coach/", "my_coach"],
        ["t.me/my_coach", "my_coach"],
    ])("normalizes %j to %j", (value, expected) => {
        expect(telegram.safeParse(value)).toMatchObject({ success: true, data: expected });
    });

    it.each(["ab1", "coach-user", "my coach", "_coach1", "coach_", "12345", "مربی_بدنسازی"])("rejects %j", (value) => {
        expect(telegram.safeParse(value).success).toBe(false);
    });
});

describe("whatsappPhone", () => {
    it.each(["", "   ", undefined])("treats %j as omitted", (value) => {
        expect(whatsapp.safeParse(value)).toMatchObject({ success: true, data: undefined });
    });

    it.each([
        ["+989123456789", "989123456789"],
        ["+98 912 345 6789", "989123456789"],
        ["00989123456789", "989123456789"],
        ["989123456789", "989123456789"],
        ["09123456789", "989123456789"],
        ["9123456789", "989123456789"],
        ["۰۹۱۲۳۴۵۶۷۸۹", "989123456789"],
        ["+1 (555) 123-4567", "15551234567"],
    ])("normalizes %j to %j", (value, expected) => {
        expect(whatsapp.safeParse(value)).toMatchObject({ success: true, data: expected });
    });

    it.each(["+98912", "0912", "+0123456789", "call me maybe", "+98abc456789"])("rejects %j", (value) => {
        expect(whatsapp.safeParse(value).success).toBe(false);
    });
});

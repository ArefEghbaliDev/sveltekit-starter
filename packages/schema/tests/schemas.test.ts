import { describe, expect, it } from "vite-plus/test";
import {
    loginSchema,
    signupSchema,
    verifySignupOtpSchema,
    resetPasswordSchema,
    planComposeSchema,
    planUpdateSchema,
    traineeOnboardingSchema,
    movementInsertSchema,
    presignVideoRequestSchema,
    paginationResponseSchema,
} from "../src/index.ts";

const validSignup = {
    first_name: "سارا",
    last_name: "احمدی",
    phone_number: "09121234567",
    password: "secret-pass",
    gender: "female" as const,
    province: "تهران",
    city: "تهران",
    user_type: "trainee" as const,
};

describe("auth schemas", () => {
    it("accepts a local phone number and a password", () => {
        expect(loginSchema.parse({ phone_number: "09121234567", password: "x" })).toEqual({
            phone_number: "09121234567",
            password: "x",
        });
    });

    it.each(["0912123456", "08121234567", "091212345678", "not-a-phone"])("rejects the phone number %s", (phone_number) => {
        expect(loginSchema.safeParse({ phone_number, password: "x" }).success).toBe(false);
    });

    it("rejects a password longer than 72 characters", () => {
        expect(loginSchema.safeParse({ phone_number: "09121234567", password: "a".repeat(73) }).success).toBe(false);
    });

    it("accepts a complete signup payload", () => {
        expect(signupSchema.safeParse(validSignup).success).toBe(true);
    });

    it("rejects an unknown gender or user type", () => {
        expect(signupSchema.safeParse({ ...validSignup, gender: "other" }).success).toBe(false);
        expect(signupSchema.safeParse({ ...validSignup, user_type: "admin" }).success).toBe(false);
    });

    it("requires province and city", () => {
        expect(signupSchema.safeParse({ ...validSignup, province: "" }).success).toBe(false);
        expect(signupSchema.safeParse({ ...validSignup, city: "" }).success).toBe(false);
    });

    it("requires a six digit OTP", () => {
        expect(verifySignupOtpSchema.safeParse({ ...validSignup, code: "123456" }).success).toBe(true);
        expect(verifySignupOtpSchema.safeParse({ ...validSignup, code: "12345" }).success).toBe(false);
        expect(verifySignupOtpSchema.safeParse({ ...validSignup, code: "abcdef" }).success).toBe(false);
    });

    it("requires a token for the final password reset", () => {
        expect(
            resetPasswordSchema.safeParse({
                phone_number: "09121234567",
                token: "t",
                password: "new-pass",
            }).success,
        ).toBe(true);
        expect(
            resetPasswordSchema.safeParse({
                phone_number: "09121234567",
                token: "",
                password: "new-pass",
            }).success,
        ).toBe(false);
    });
});

describe("plan schemas", () => {
    const workoutPlan = {
        plan: {
            traineeId: "trainee-1",
            title: "برنامه حجم",
            type: "workout" as const,
            duration: 4,
        },
        sessions: [
            {
                name: "سینه و پشت بازو",
                movements: [{ movementId: crypto.randomUUID(), sets: 3, reps: 12 }],
            },
        ],
        meals: [],
    };

    it("accepts a workout plan with at least one session", () => {
        expect(planComposeSchema.safeParse(workoutPlan).success).toBe(true);
    });

    it("accepts and trims a movement description", () => {
        const result = planComposeSchema.safeParse({
            ...workoutPlan,
            sessions: [
                {
                    name: "جلسه",
                    movements: [
                        {
                            movementId: crypto.randomUUID(),
                            sets: 3,
                            reps: 12,
                            description: "  آرام و کنترل‌شده  ",
                        },
                    ],
                },
            ],
        });
        expect(result.success).toBe(true);
        if (result.success) expect(result.data.sessions[0].movements[0].description).toBe("آرام و کنترل‌شده");
    });

    it("accepts a movement without a description", () => {
        const result = planComposeSchema.safeParse(workoutPlan);
        expect(result.success).toBe(true);
        if (result.success) expect(result.data.sessions[0].movements[0].description).toBeUndefined();
    });

    it("rejects a non-string movement description", () => {
        const result = planComposeSchema.safeParse({
            ...workoutPlan,
            sessions: [
                {
                    name: "جلسه",
                    movements: [{ movementId: crypto.randomUUID(), sets: 3, reps: 12, description: 12 }],
                },
            ],
        });
        expect(result.success).toBe(false);
    });

    it("rejects a workout plan without sessions", () => {
        const result = planComposeSchema.safeParse({ ...workoutPlan, sessions: [] });
        expect(result.success).toBe(false);
    });

    it("rejects a session without movements", () => {
        const result = planComposeSchema.safeParse({
            ...workoutPlan,
            sessions: [{ name: "جلسه", movements: [] }],
        });
        expect(result.success).toBe(false);
    });

    it("rejects a non-uuid movement id", () => {
        const result = planComposeSchema.safeParse({
            ...workoutPlan,
            sessions: [{ name: "جلسه", movements: [{ movementId: "1", sets: 3, reps: 10 }] }],
        });
        expect(result.success).toBe(false);
    });

    const movement = (supersetGroup?: number) => ({
        movementId: crypto.randomUUID(),
        sets: 3,
        reps: 12,
        ...(supersetGroup === undefined ? {} : { supersetGroup }),
    });

    const withMovements = (...groups: (number | undefined)[]) => ({
        ...workoutPlan,
        sessions: [{ name: "جلسه", movements: groups.map((group) => movement(group)) }],
    });

    it("accepts consecutive movements as a superset", () => {
        const result = planComposeSchema.safeParse(withMovements(undefined, 1, 1));
        expect(result.success).toBe(true);
        if (result.success)
            expect(result.data.sessions[0].movements.map((item) => item.supersetGroup)).toEqual([undefined, 1, 1]);
    });

    it("accepts two supersets in the same session", () => {
        expect(planComposeSchema.safeParse(withMovements(1, 1, undefined, 2, 2)).success).toBe(true);
    });

    it("allows gaps in superset numbering", () => {
        expect(planComposeSchema.safeParse(withMovements(1, 1, 3, 3)).success).toBe(true);
    });

    it("scopes superset numbers to their own session", () => {
        const result = planComposeSchema.safeParse({
            ...workoutPlan,
            sessions: [
                { name: "جلسه ۱", movements: [movement(1), movement(1)] },
                { name: "جلسه ۲", movements: [movement(1), movement(1)] },
            ],
        });
        expect(result.success).toBe(true);
    });

    it("rejects a superset group with a single movement", () => {
        expect(planComposeSchema.safeParse(withMovements(1, 1, 2)).success).toBe(false);
    });

    it("rejects a superset whose members are not consecutive", () => {
        expect(planComposeSchema.safeParse(withMovements(1, 1, undefined, 1)).success).toBe(false);
    });

    it("rejects a superset group below 1", () => {
        expect(planComposeSchema.safeParse(withMovements(0, 0)).success).toBe(false);
    });

    it("accepts a diet plan with meals and no sessions", () => {
        const result = planComposeSchema.safeParse({
            plan: { traineeId: "trainee-1", title: "رژیم", type: "diet", duration: 1 },
            sessions: [],
            meals: [{ dayOfWeek: 1, name: "صبحانه", calories: 300 }],
        });
        expect(result.success).toBe(true);
    });

    it("rejects a diet plan without meals", () => {
        const result = planComposeSchema.safeParse({
            plan: { traineeId: "trainee-1", title: "رژیم", type: "diet", duration: 1 },
            sessions: [],
            meals: [],
        });
        expect(result.success).toBe(false);
    });

    it("rejects a duration outside 1..104 weeks", () => {
        for (const duration of [0, 105]) {
            expect(
                planComposeSchema.safeParse({
                    ...workoutPlan,
                    plan: { ...workoutPlan.plan, duration },
                }).success,
            ).toBe(false);
        }
    });

    it("rejects an empty title", () => {
        expect(
            planComposeSchema.safeParse({
                ...workoutPlan,
                plan: { ...workoutPlan.plan, title: "   " },
            }).success,
        ).toBe(false);
    });

    const planUpdate = {
        planId: crypto.randomUUID(),
        plan: { title: "برنامه حجم", duration: 6 },
        sessions: workoutPlan.sessions,
        meals: [],
    };

    it("accepts a plan update payload", () => {
        expect(planUpdateSchema.safeParse(planUpdate).success).toBe(true);
    });

    it("accepts a diet plan update payload", () => {
        const result = planUpdateSchema.safeParse({
            ...planUpdate,
            plan: { title: "رژیم", duration: 2 },
            sessions: [],
            meals: [{ dayOfWeek: 1, name: "صبحانه", calories: 300 }],
        });
        expect(result.success).toBe(true);
    });

    it("rejects a plan update without a uuid plan id", () => {
        expect(planUpdateSchema.safeParse({ ...planUpdate, planId: "1" }).success).toBe(false);
    });

    it("rejects a plan update with an empty title or bad duration", () => {
        expect(planUpdateSchema.safeParse({ ...planUpdate, plan: { title: "  ", duration: 6 } }).success).toBe(false);
        expect(planUpdateSchema.safeParse({ ...planUpdate, plan: { title: "تست", duration: 0 } }).success).toBe(false);
    });

    it("rejects a plan update with an invalid superset group", () => {
        const result = planUpdateSchema.safeParse({
            ...planUpdate,
            sessions: [{ name: "جلسه", movements: [movement(1)] }],
        });
        expect(result.success).toBe(false);
    });
});

describe("trainee onboarding schema", () => {
    const valid = {
        height: 170,
        weight: 70,
        experience: "beginner" as const,
        availability: "عصرها",
        goal: "حجم",
    };

    it("accepts measurements inside the allowed ranges", () => {
        expect(traineeOnboardingSchema.safeParse(valid).success).toBe(true);
    });

    it("rejects out-of-range height and weight", () => {
        expect(traineeOnboardingSchema.safeParse({ ...valid, height: 99 }).success).toBe(false);
        expect(traineeOnboardingSchema.safeParse({ ...valid, height: 251 }).success).toBe(false);
        expect(traineeOnboardingSchema.safeParse({ ...valid, weight: 29 }).success).toBe(false);
        expect(traineeOnboardingSchema.safeParse({ ...valid, weight: 301 }).success).toBe(false);
    });

    it("rejects an unknown experience level", () => {
        expect(traineeOnboardingSchema.safeParse({ ...valid, experience: "expert" }).success).toBe(false);
    });
});

describe("movement and video schemas", () => {
    it("requires at least one category", () => {
        const base = { name: "پرس سینه", description: null, thumbnail: null, videoUrl: null };

        expect(movementInsertSchema.safeParse({ ...base, categoryIds: [] }).success).toBe(false);
        expect(movementInsertSchema.safeParse({ ...base, categoryIds: ["c1"] }).success).toBe(true);
    });

    it("accepts only supported video mime types and extensions", () => {
        expect(presignVideoRequestSchema.safeParse({ mimeType: "video/mp4", extension: "mp4" }).success).toBe(true);
        expect(presignVideoRequestSchema.safeParse({ mimeType: "video/avi", extension: "mp4" }).success).toBe(false);
        expect(presignVideoRequestSchema.safeParse({ mimeType: "video/mp4", extension: "avi" }).success).toBe(false);
    });
});

describe("pagination response schema", () => {
    it("accepts a complete pagination payload", () => {
        expect(
            paginationResponseSchema.safeParse({
                page: 1,
                limit: 10,
                total: 3,
                totalPages: 1,
                hasNextPage: false,
                hasPrevPage: false,
            }).success,
        ).toBe(true);
    });
});

import z from "zod/v4";
import { planProgressSchema, planTypeSchema } from "./plan.types.ts";

export const traineeSchema = z.object({
    id: z.string(),
    name: z.string(),
    gender: z.string(),
    coachId: z.string().nullable(),
    province: z.string(),
    city: z.string(),
    createdAt: z.date(),
    is_supended: z.boolean(),
    suspension_reason: z.string().nullable(),
});
export type Trainee = z.infer<typeof traineeSchema>;

export const heightRange = { min: 100, max: 250 } as const;
export const weightRange = { min: 30, max: 300 } as const;

export const traineeOnboardingSchema = z.object({
    height: z
        .number("قد را وارد کن")
        .min(heightRange.min, "قد باید بین ۱۰۰ تا ۲۵۰ سانتی‌متر باشد")
        .max(heightRange.max, "قد باید بین ۱۰۰ تا ۲۵۰ سانتی‌متر باشد"),
    weight: z
        .number("وزن را وارد کن")
        .min(weightRange.min, "وزن باید بین ۳۰ تا ۳۰۰ کیلوگرم باشد")
        .max(weightRange.max, "وزن باید بین ۳۰ تا ۳۰۰ کیلوگرم باشد"),
    experience: z.enum(["beginner", "intermediate", "professional"], "سطح تجربه را انتخاب کن"),
    availability: z.string("دسترس را وارد کن").trim().min(1, "لطفا زمان‌های دسترسی‌ات را بنویس"),
    goal: z.string("هدف را وارد کن").trim().min(1, "لطفا هدف تمرینی خود را بنویس"),
});

export type TraineeOnboardingInput = z.infer<typeof traineeOnboardingSchema>;

// ---------- coach-side trainee views (remote functions) ----------

export const traineePlanSummarySchema = z.object({
    id: z.string(),
    title: z.string(),
    type: planTypeSchema,
    createdAt: z.date(),
    progress: planProgressSchema,
});
export type TraineePlanSummary = z.infer<typeof traineePlanSummarySchema>;

export const traineeListItemSchema = z.object({
    id: z.string(),
    name: z.string(),
    image: z.string().nullable(),
    gender: z.string(),
    province: z.string(),
    city: z.string(),
    createdAt: z.date(),
    pendingRequests: z.number(),
    currentPlan: traineePlanSummarySchema.nullable(),
    onboardingInfo: traineeOnboardingSchema,
});
export type TraineeListItem = z.infer<typeof traineeListItemSchema>;

export const traineeDetailSchema = z.object({
    trainee: traineeListItemSchema.omit({ pendingRequests: true, currentPlan: true }),
    currentPlan: traineePlanSummarySchema.nullable(),
    plans: z.array(traineePlanSummarySchema), // newest first
});
export type TraineeDetail = z.infer<typeof traineeDetailSchema>;

export const traineeProgressOverviewSchema = z.object({
    traineeId: z.string(),
    name: z.string(),
    image: z.string().nullable(),
    planId: z.string(),
    planTitle: z.string(),
    totalSessions: z.number(),
    reachedSessions: z.number(),
});
export type TraineeProgressOverview = z.infer<typeof traineeProgressOverviewSchema>;

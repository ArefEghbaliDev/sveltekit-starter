import { z } from "zod/v4";
import { planEndedReasonSchema, planTypeSchema } from "@fitness/schema";

export const planParamsSchema = z.object({
    planId: z.uuid(),
});

export const sessionParamsSchema = z.object({
    planId: z.uuid(),
    sessionId: z.uuid(),
});

export const planHistoryItemSchema = z.object({
    id: z.string(),
    title: z.string(),
    description: z.string().nullable(),
    type: planTypeSchema,
    duration: z.number().int(),
    completedAt: z.date().nullable(),
    endedReason: planEndedReasonSchema.nullable(),
    createdAt: z.date(),
    coachName: z.string(),
    totalSessions: z.number(),
    reachedSessions: z.number(),
});
export type PlanHistoryItem = z.infer<typeof planHistoryItemSchema>;

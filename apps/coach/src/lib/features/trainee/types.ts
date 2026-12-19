import { z } from "zod/v4";

export const assignTraineePayloadSchema = z.object({
    traineeId: z.string(),
});

export const suspendTraineePayloadSchema = z.object({
    traineeId: z.string(),
    reason: z.string().min(30, { error: "Reason too short" }),
});

export const pendingTraineeRequestSchema = z.object({
    id: z.string(),
    traineeId: z.string(),
    name: z.string(),
    image: z.string().nullable(),
    city: z.string(),
    province: z.string(),
    goal: z.string().nullable(),
    createdAt: z.date(),
});
export type PendingTraineeRequest = z.infer<typeof pendingTraineeRequestSchema>;

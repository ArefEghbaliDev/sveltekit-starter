import z from "zod/v4";

export const queryGetPlansSchema = z.object({
    type: z.enum(["all", "diet", "workout"]),
    limit: z.number().optional(),
    page: z.number(),
});

export const queryTraineeIdSchema = z.string().nullable();

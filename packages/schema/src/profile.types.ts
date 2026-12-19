import z from "zod/v4";

export const coachSchema = z.object({
    id: z.string(),
    name: z.string(),
    image: z.string().nullable(),
});
export type Coach = z.infer<typeof coachSchema>;

export const coachUpdateSchema = coachSchema.partial().pick({
    name: true,
});
export type CoachUpdate = z.infer<typeof coachUpdateSchema>;

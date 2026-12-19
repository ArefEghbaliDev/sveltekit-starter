import { z } from "zod/v4";

export const coachSchema = z.object({
    id: z.string(),
    name: z.string(),
    code: z.string(),
    province: z.string(),
    city: z.string(),
    createdAt: z.string(),
});
export type Coach = z.infer<typeof coachSchema>;

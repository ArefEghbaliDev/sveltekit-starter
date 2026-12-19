import { z } from "zod/v4";

export const requestPlanTypeSchema = z.enum(["diet", "workout"]);
export type RequestPlanType = z.infer<typeof requestPlanTypeSchema>;

export const requestPlanSchema = z
    .object({
        type: requestPlanTypeSchema,
        notes: z.string().trim().max(2000, "توضیح حداکثر ۲۰۰۰ حرف باشد").optional(),
        audioKey: z.string().optional(),
        imageKeys: z.array(z.string()).max(3, "حداکثر ۳ عکس انتخاب کن").default([]),
    })
    .superRefine((data, ctx) => {
        if (!data.notes?.trim() && !data.audioKey) {
            ctx.addIssue({
                code: "custom",
                message: "حداقل یک توضیح یا یک وویس لازم است",
            });
        }
    });

export type RequestPlanInput = z.infer<typeof requestPlanSchema>;

export type PendingPlanRequest = {
    id: string;
    type: RequestPlanType;
    notes: string | null;
    audioUrl: string | null;
    imageUrls: string[];
    createdAt: Date;
};

import z from "zod/v4";

export const categorySchema = z.object({
    id: z.string(),
    name: z.string(),
});
export type Category = z.infer<typeof categorySchema>;

export const movementBaseSchema = z.object({
    id: z.string(),
    name: z.string(),
    description: z.string().nullable(),
    thumbnail: z.string().nullable(),
    videoUrl: z.string().nullable(),
    publicMovementId: z.string().nullable(),
    createdAt: z.date(),
    categories: z.array(categorySchema),
});
export type Movement = z.infer<typeof movementBaseSchema>;

export const movementInsertSchema = movementBaseSchema
    .pick({
        name: true,
        description: true,
        thumbnail: true,
        videoUrl: true,
    })
    .extend({
        categoryIds: z.array(z.string()).min(1, "حداقل یک دسته‌بندی انتخاب کنید"),
        /** Selects a ready-made video from the shared library instead of an upload. */
        publicVideoId: z.uuid().optional(),
    });
export type MovementInsert = z.infer<typeof movementInsertSchema>;
export type MovementUpdate = Omit<MovementInsert, "categoryIds"> & {
    categoryIds?: string[];
};

export const getMovementsPayloadSchema = z.object({
    category: z.string().optional(),
    search: z.string().optional(),
});

/** A ready-made movement from the shared library (read-only for coaches). */
export const publicMovementSchema = z.object({
    id: z.uuid(),
    number: z.number().int().positive(),
    name: z.string(),
    category: categorySchema,
    durationSec: z.number().int().nonnegative().nullable(),
    /** Presigned URL for the picker; the client never submits these. */
    thumbnailUrl: z.url(),
    /** Set when this coach already copied the public movement into their library. */
    materializedMovementId: z.uuid().nullable(),
});
export type PublicMovement = z.infer<typeof publicMovementSchema>;

export const getPublicMovementsPayloadSchema = z.object({
    search: z.string().trim().optional(),
    categoryId: z.uuid().optional(),
    page: z.number().int().min(1).default(1),
});
export type GetPublicMovementsPayload = z.infer<typeof getPublicMovementsPayloadSchema>;

export const usePublicMovementPayloadSchema = z.object({
    publicMovementId: z.uuid(),
});
export type UsePublicMovementPayload = z.infer<typeof usePublicMovementPayloadSchema>;

import z from "zod/v3";
import z4 from "zod/v4";
import { movementInsertSchema, type Movement, type PublicVideo } from "@fitness/schema";

export type MovementVideoStatus = "pending" | "processing" | "ready" | "failed";

/** Coach-side movement including its demo video's state and library selection. */
export type CoachMovement = Movement & {
    videoStatus: MovementVideoStatus | null;
    /** Set when the movement uses a ready-made library video. */
    publicVideo: PublicVideo | null;
};

export const queryGetMovementsSchema = z.object({
    category: z.string(),
    search: z.string().optional(),
    limit: z.number().optional(),
    page: z.number(),
});

const uuidSchema = z4.uuid();

/** A movement is its demo video, so the key must be a server-issued `{videoId}/video.mp4`. */
const videoKeySchema = z4
    .string()
    .trim()
    .regex(/^[^/]+\/video\.mp4$/, "بارگذاری ویدیو حرکت الزامی است")
    .refine((value) => uuidSchema.safeParse(value.split("/")[0]).success, "شناسه ویدیو معتبر نیست");

/** Keys produced by `POST /api/thumbnails`. Anything else is ignored by the resolver below. */
const customThumbnailPattern = /^thumbnails\/[0-9a-f-]{36}\.(?:jpe?g|png|webp)$/i;

const movementMutationBaseSchema = movementInsertSchema.extend({
    name: z4.string().trim().min(1, "نام حرکت را بنویسید"),
    /** An uploaded video key; omit when a library video is selected. */
    videoUrl: videoKeySchema.optional(),
    /** A ready-made library video; omit when a video is uploaded. */
    publicVideoId: uuidSchema.optional(),
    thumbnail: z4.string().trim().nullable().optional(),
    categoryIds: z4
        .array(uuidSchema)
        .min(1, "حداقل یک دسته‌بندی انتخاب کنید")
        .transform((ids) => [...new Set(ids)]),
});

const hasExactlyOneVideo = (input: { videoUrl?: string; publicVideoId?: string }) =>
    Boolean(input.videoUrl) !== Boolean(input.publicVideoId);

const videoChoiceMessage = "یکی از ویدیوهای کتابخانه یا ویدیوی بارگذاری‌شده را انتخاب کنید";

export const movementMutationSchema = movementMutationBaseSchema.refine(hasExactlyOneVideo, {
    message: videoChoiceMessage,
    path: ["videoUrl"],
});

export const updateMovementSchema = z4
    .object({
        id: uuidSchema,
        ...movementMutationBaseSchema.shape,
    })
    .refine(hasExactlyOneVideo, {
        message: videoChoiceMessage,
        path: ["videoUrl"],
    });

/**
 * Never trust a client-supplied object key: only keys created by the thumbnail
 * upload endpoint survive, everything else falls back to the video's worker frame.
 */
export function resolveMovementThumbnail(videoUrl: string, thumbnail: string | null | undefined): string {
    if (thumbnail && customThumbnailPattern.test(thumbnail)) return thumbnail;
    return `${videoUrl.split("/")[0]}/thumb.jpg`;
}

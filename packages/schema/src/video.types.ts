import { z } from "zod/v4";

/** Maximum allowed upload size for a single movement demo video (100 MB). */
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

/** Default TTL (seconds) for presigned GET URLs. */
export const VIDEO_PRESIGN_TTL = 1800;

/** Allowed MIME types for movement demo video uploads. */
export const VIDEO_MIME_TYPES = ["video/mp4", "video/webm", "video/quicktime"] as const;

/** Allowed file extensions (validated server-side from the client filename). */
export const VIDEO_EXTENSIONS = ["mp4", "webm", "mov"] as const;

export type VideoMimeType = (typeof VIDEO_MIME_TYPES)[number];
export type VideoExtension = (typeof VIDEO_EXTENSIONS)[number];

/** Maximum allowed upload size for a custom movement cover image (5 MB). */
export const MAX_THUMBNAIL_BYTES = 5 * 1024 * 1024;

/** Allowed MIME types for custom movement cover images. */
export const THUMBNAIL_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

/** Allowed file extensions for custom movement cover images. */
export const THUMBNAIL_EXTENSIONS = ["jpg", "jpeg", "png", "webp"] as const;

export type ThumbnailMimeType = (typeof THUMBNAIL_MIME_TYPES)[number];
export type ThumbnailExtension = (typeof THUMBNAIL_EXTENSIONS)[number];

export const videoStatusSchema = z.enum(["pending", "processing", "ready", "failed"]);
export type VideoStatus = z.infer<typeof videoStatusSchema>;

export const presignVideoRequestSchema = z.object({
    movementId: z.string().uuid().optional().nullable(),
    mimeType: z.enum(VIDEO_MIME_TYPES),
    extension: z.enum(VIDEO_EXTENSIONS),
});
export type PresignVideoRequest = z.infer<typeof presignVideoRequestSchema>;

export const presignVideoResponseSchema = z.object({
    videoId: z.uuid(),
    url: z.url(),
    fields: z.record(z.string(), z.string()),
    key: z.string(),
});
export type PresignVideoResponse = z.infer<typeof presignVideoResponseSchema>;

export const completeVideoRequestSchema = z.object({
    videoId: z.string().uuid(),
});
export type CompleteVideoRequest = z.infer<typeof completeVideoRequestSchema>;

export const completeVideoResponseSchema = z.object({
    ok: z.boolean(),
});
export type CompleteVideoResponse = z.infer<typeof completeVideoResponseSchema>;

export const videoStatusResponseSchema = z.object({
    status: videoStatusSchema,
    durationSec: z.number().int().nonnegative().optional(),
    error: z.string().optional(),
});
export type VideoStatusResponse = z.infer<typeof videoStatusResponseSchema>;

export const deleteVideoResponseSchema = z.object({
    ok: z.boolean(),
});
export type DeleteVideoResponse = z.infer<typeof deleteVideoResponseSchema>;

export const uploadThumbnailResponseSchema = z.object({
    key: z.string(),
    /** Short-lived presigned URL used only to preview the unsaved upload. */
    url: z.url(),
});
export type UploadThumbnailResponse = z.infer<typeof uploadThumbnailResponseSchema>;

/** A ready-made demo video from the shared library (read-only for coaches). */
export const publicVideoSchema = z.object({
    id: z.uuid(),
    name: z.string(),
    durationSec: z.number().int().nonnegative().nullable(),
    /** Presigned URLs for the picker; the client never submits these. */
    thumbnailUrl: z.url(),
    videoUrl: z.url(),
});
export type PublicVideo = z.infer<typeof publicVideoSchema>;

export const getPublicVideosPayloadSchema = z.object({
    search: z.string().trim().optional(),
    page: z.number().int().min(1).default(1),
});
export type GetPublicVideosPayload = z.infer<typeof getPublicVideosPayloadSchema>;

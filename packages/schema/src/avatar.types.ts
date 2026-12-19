import { z } from "zod/v4";

/** Maximum size of the final avatar upload (5 MB). */
export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

/** Allowed MIME types for avatar uploads. */
export const AVATAR_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

/** Allowed file extensions for avatar objects. */
export const AVATAR_EXTENSIONS = ["jpg", "png", "webp"] as const;

export type AvatarMimeType = (typeof AVATAR_MIME_TYPES)[number];
export type AvatarExtension = (typeof AVATAR_EXTENSIONS)[number];

export const avatarUploadResponseSchema = z.object({
    url: z.string().startsWith("/api/avatars/"),
});

export type AvatarUploadResponse = z.infer<typeof avatarUploadResponseSchema>;

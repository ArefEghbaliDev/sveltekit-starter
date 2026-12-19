import { Client, PostPolicy } from "minio";
import { randomUUID } from "node:crypto";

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

export type StorageConfig = {
    /** Garage S3 endpoint reachable from the server, e.g. "garage:3900". */
    endpoint: string;
    /**
     * Public S3 endpoint used only when signing browser-facing URLs,
     * e.g. "s3.gymlab.ir". Defaults to `endpoint` for local development.
     */
    publicEndpoint?: string;
    accessKey: string;
    secretKey: string;
    region: string;
    bucketOriginal: string;
    bucketReady: string;
    useSSL?: boolean;
    publicUseSSL?: boolean;
};

/** Shared demo videos live under this prefix and must never be deleted. */
export const PUBLIC_VIDEO_PREFIX = "public/";

export function isPublicVideoKey(key: string) {
    return key.startsWith(PUBLIC_VIDEO_PREFIX);
}

/** Public object-key layout helpers (all keys are server-generated UUIDs). */
export function videoKeys(videoId: string) {
    return {
        original: (ext: VideoExtension) => `${videoId}/original.${ext}`,
        ready: `${videoId}/video.mp4`,
        thumb: `${videoId}/thumb.jpg`,
    };
}

/** Allowed file extensions for avatar objects (server-generated). */
export type AvatarExtension = "jpg" | "png" | "webp";

/** Allowed MIME types for avatar uploads. */
export type ImageMimeType = "image/jpeg" | "image/png" | "image/webp";

/** Object-key layout for avatars: avatars/<uuid>.<ext>. */
export const AVATAR_PREFIX = "avatars/";

/** Strict avatar file name: <uuid>.<jpg|png|webp>. */
export const AVATAR_FILE_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i;

/**
 * Generates a server-generated avatar object key.
 */
export function avatarObjectKey(extension: AvatarExtension) {
    return `${AVATAR_PREFIX}${randomUUID()}.${extension}`;
}

/** Converts avatars/<uuid>.<ext> to /api/avatars/<uuid>.<ext>, or null if malformed. */
export function avatarUrlForKey(key: string) {
    if (!key.startsWith(AVATAR_PREFIX)) return null;
    const file = key.slice(AVATAR_PREFIX.length);
    return AVATAR_FILE_RE.test(file) ? `/api/avatars/${file}` : null;
}

/** Converts /api/avatars/<uuid>.<ext> to avatars/<uuid>.<ext>, or null if malformed. */
export function avatarKeyFromUrl(url: string) {
    const prefix = "/api/avatars/";
    if (!url.startsWith(prefix)) return null;
    const file = url.slice(prefix.length);
    return AVATAR_FILE_RE.test(file) ? `${AVATAR_PREFIX}${file}` : null;
}

/**
 * Sniffs magic bytes so a renamed arbitrary file can never be stored as an avatar.
 */
export function sniffImageMime(buffer: Buffer): ImageMimeType | null {
    if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        return "image/jpeg";
    }
    if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
        return "image/png";
    }
    if (
        buffer.length >= 12 &&
        buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP"
    ) {
        return "image/webp";
    }
    return null;
}

/** Allowed file extensions for custom movement cover images. */
export type ThumbnailExtension = "jpg" | "jpeg" | "png" | "webp";

/**
 * Custom covers live outside the `{videoId}/` namespace so the media worker can
 * never overwrite them when it regenerates the video's first frame.
 */
export function customThumbnailKey(extension: ThumbnailExtension) {
    return `thumbnails/${randomUUID()}.${extension}`;
}

export type Storage = ReturnType<typeof createStorage>;

function createClient(config: StorageConfig, endpoint: string, useSSL: boolean): Client {
    const [host, portPart] = endpoint.split(":");
    return new Client({
        endPoint: host,
        port: portPart ? Number(portPart) : useSSL ? 443 : 80,
        useSSL,
        accessKey: config.accessKey,
        secretKey: config.secretKey,
        region: config.region,
        pathStyle: true,
    });
}

export function createStorage(config: StorageConfig) {
    // Server operations (head/get/put/remove) always use the internal endpoint.
    const client = createClient(config, config.endpoint, config.useSSL ?? false);

    // Browsers can only reach the public endpoint, so URL signing uses it.
    const publicEndpoint = config.publicEndpoint?.trim();
    const publicClient = publicEndpoint ? createClient(config, publicEndpoint, config.publicUseSSL ?? false) : client;

    const bucketOriginal = config.bucketOriginal;
    const bucketReady = config.bucketReady;

    /**
     * Generates a policy-checked presigned POST so the browser can upload the
     * original object directly to Garage. The policy enforces max size and MIME
     * type independent of the UI; the object key is server-generated.
     */
    async function presignPostPut(videoId: string, ext: VideoExtension, contentType: VideoMimeType) {
        const key = `${videoId}/original.${ext}`;
        const policy = new PostPolicy();
        policy.setBucket(bucketOriginal);
        policy.setKey(key);
        policy.setContentType(contentType);
        policy.setContentLengthRange(0, MAX_VIDEO_BYTES);
        const { postURL, formData } = await publicClient.presignedPostPolicy(policy);
        return { url: postURL, fields: formData, key };
    }

    /** Short-lived presigned GET URL for an object (ready bucket by default). */
    async function presignGet(key: string, ttlSeconds = VIDEO_PRESIGN_TTL, bucket = bucketReady) {
        return publicClient.presignedGetObject(bucket, key, ttlSeconds);
    }

    /** Head object (exists + metadata). */
    async function head(key: string, bucket = bucketReady) {
        return client.statObject(bucket, key);
    }

    /** Remove an object from the given bucket (ready bucket by default). */
    async function remove(key: string, bucket = bucketReady) {
        // Shared demo videos are referenced by many movements; never delete them.
        if (isPublicVideoKey(key)) return;
        await client.removeObject(bucket, key);
    }

    /** Remove the original upload object after a successful transcode. */
    async function removeOriginal(key: string) {
        await client.removeObject(bucketOriginal, key);
    }

    /** Upload a buffer to a bucket. */
    async function putObject(bucket: string, key: string, data: Buffer, contentType: string) {
        await client.putObject(bucket, key, data, data.length, { "Content-Type": contentType });
    }

    /** Download an object as a readable stream. */
    async function getObject(bucket: string, key: string) {
        return client.getObject(bucket, key);
    }

    return {
        bucketOriginal,
        bucketReady,
        presignPostPut,
        presignGet,
        head,
        remove,
        removeOriginal,
        putObject,
        getObject,
    };
}

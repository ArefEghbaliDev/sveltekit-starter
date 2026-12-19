import { execFile } from "node:child_process";
import { access, mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { createStorage } from "@fitness/storage";
import { getDb as createDbClient, requireEnv } from "./client.ts";
import { publicVideo } from "./schema.ts";

const run = promisify(execFile);
/** ffmpeg writes progress to stderr; keep well above the 1 MiB default. */
const execOptions = { maxBuffer: 32 * 1024 * 1024 };

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");

function readLimit(): number | null {
    const inline = args.find((arg) => arg.startsWith("--limit="));
    const flagIndex = args.indexOf("--limit");
    const raw = inline ? inline.slice("--limit=".length) : flagIndex === -1 ? null : args[flagIndex + 1];
    const value = Number(raw);
    return Number.isInteger(value) && value > 0 ? value : null;
}

const limit = readLimit();

/** Everything that is not a flag or a flag value is the input directory. */
const dirArg = args.find((arg, index) => !arg.startsWith("--") && !(index > 0 && args[index - 1] === "--limit"));
// Defaults to <repo>/public-videos regardless of the script's working directory.
const dir = dirArg ? path.resolve(dirArg) : fileURLToPath(new URL("../../../public-videos", import.meta.url));

/** "۱۲-حرکت اول" -> 12 => "حرکت اول" */
function toAsciiNumber(value: string) {
    return Number(
        value.replace(/[\u06F0-\u06F9\u0660-\u0669]/g, (digit) => {
            const code = digit.charCodeAt(0);
            return String(code - (code >= 0x06f0 ? 0x06f0 : 0x0660));
        }),
    );
}

const names = new Map<number, string>();
for (const line of (await readFile(path.join(dir, "names.txt"), "utf8")).split(/\r?\n/)) {
    const match = line.trim().match(/^([0-9\u06F0-\u06F9\u0660-\u0669]+)\s*[-.)]\s*(.+)$/);
    if (match) names.set(toAsciiNumber(match[1]), match[2].trim());
}

if (names.size === 0) {
    console.error(`No "N-Name" lines found in ${path.join(dir, "names.txt")}.`);
    process.exit(1);
}

// Phone exports are usually .mov; accept .mp4/.m4v too, case-insensitively.
const SOURCE_EXTENSIONS = [".mov", ".mp4", ".m4v"] as const;
const sourcesByNumber = new Map<number, string[]>();
for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const match = entry.name.match(/^(\d+)\.(?:mov|mp4|m4v)$/i);
    if (!match) continue;
    const n = Number(match[1]);
    sourcesByNumber.set(n, [...(sourcesByNumber.get(n) ?? []), entry.name]);
}

function extensionRank(file: string) {
    const lower = file.toLowerCase();
    const index = SOURCE_EXTENSIONS.findIndex((ext) => lower.endsWith(ext));
    return index === -1 ? SOURCE_EXTENSIONS.length : index;
}

/** Picks the highest-priority source for a number: .mov, then .mp4, then .m4v. */
function sourceFile(n: number): string | null {
    const files = sourcesByNumber.get(n);
    if (!files?.length) return null;
    const best = [...files].sort((a, b) => extensionRank(a) - extensionRank(b))[0];
    return path.join(dir, best);
}

// Surface mismatches before processing: extra files are ignored, missing files fail below.
for (const [n, files] of sourcesByNumber) {
    if (!names.has(n)) {
        console.warn(`! ${files.join(", ")} has no entry in names.txt and will be ignored.`);
    } else if (files.length > 1) {
        console.warn(`! ${n}: multiple source files (${files.join(", ")}); using ${path.basename(sourceFile(n)!)}.`);
    }
}
const missingFiles = [...names.keys()].filter((n) => !sourcesByNumber.has(n));
if (missingFiles.length > 0) {
    console.warn(`! No .mov/.mp4/.m4v file for: ${missingFiles.join(", ")}`);
}

let storage: ReturnType<typeof createStorage> | undefined;
function storageClient() {
    if (!storage) {
        storage = createStorage({
            endpoint: requireEnv("GARAGE_S3_ENDPOINT"),
            accessKey: requireEnv("GARAGE_ACCESS_KEY_ID"),
            secretKey: requireEnv("GARAGE_SECRET_ACCESS_KEY"),
            region: process.env.GARAGE_REGION ?? "garage",
            bucketOriginal: requireEnv("GARAGE_BUCKET_ORIGINAL"),
            bucketReady: requireEnv("GARAGE_BUCKET_READY"),
            useSSL: process.env.GARAGE_USE_SSL === "true",
        });
    }
    return storage;
}

let database: ReturnType<typeof createDbClient> | undefined;
function dbClient() {
    if (!database) database = createDbClient();
    return database;
}

/** 1280px max long side, even dimensions, square pixels, 30 fps. */
const SCALE_FILTER =
    "scale=min(1280\\,iw):min(1280\\,ih):force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1,fps=30";

/** Converts any MOV/MP4 source to a phone-safe H.264/AAC MP4. */
async function convert(src: string, out: string) {
    await run(
        "ffmpeg",
        [
            "-y",
            "-nostdin",
            "-loglevel",
            "error",
            "-i",
            src,
            "-map",
            "0:v:0",
            "-map",
            "0:a:0?",
            "-sn",
            "-dn",
            "-map_metadata",
            "-1",
            "-map_chapters",
            "-1",
            "-vf",
            SCALE_FILTER,
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "23",
            "-profile:v",
            "high",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-b:a",
            "128k",
            "-ac",
            "2",
            "-ar",
            "48000",
            "-movflags",
            "+faststart",
            out,
        ],
        execOptions,
    );
}

/** Grabs a frame at 1s, falling back to the first frame for very short clips. */
async function makeThumbnail(out: string, thumb: string) {
    const base = ["-y", "-nostdin", "-loglevel", "error"];
    const tail = ["-frames:v", "1", "-vf", "scale=640:-2", "-q:v", "3", thumb];
    try {
        await run("ffmpeg", [...base, "-ss", "1", "-i", out, ...tail], execOptions);
        await access(thumb);
    } catch {
        await run("ffmpeg", [...base, "-i", out, ...tail], execOptions);
    }
}

async function probeDuration(file: string): Promise<number | null> {
    const { stdout } = await run(
        "ffprobe",
        ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file],
        execOptions,
    );
    const duration = Number(String(stdout).trim());
    return Number.isFinite(duration) ? Math.round(duration) : null;
}

const entries = [...names].sort((a, b) => a[0] - b[0]).slice(0, limit ?? undefined);
const tmp = await mkdtemp(path.join(tmpdir(), "public-videos-"));
let imported = 0;
let failed = 0;

try {
    for (const [index, [n, name]] of entries.entries()) {
        const src = sourceFile(n);
        if (!src) {
            failed++;
            console.error(`✗ ${n}. ${name} — no .mov/.mp4/.m4v file`);
            continue;
        }

        const out = path.join(tmp, `${n}.mp4`);
        const thumb = path.join(tmp, `${n}.jpg`);

        try {
            if (dryRun) {
                const durationSec = await probeDuration(src);
                console.log(
                    `[dry ${index + 1}/${entries.length}] ${n}. ${name} (${durationSec ?? "?"}s) ` +
                        `${path.basename(src)} -> public/${n}/video.mp4`,
                );
                continue;
            }

            await convert(src, out);
            await makeThumbnail(out, thumb);
            const durationSec = await probeDuration(out);

            const videoKey = `public/${n}/video.mp4`;
            const thumbKey = `public/${n}/thumb.jpg`;

            const s3 = storageClient();
            await s3.putObject(s3.bucketReady, videoKey, await readFile(out), "video/mp4");
            await s3.putObject(s3.bucketReady, thumbKey, await readFile(thumb), "image/jpeg");

            await dbClient().insert(publicVideo).values({ name, videoKey, thumbKey, durationSec }).onConflictDoUpdate({
                target: publicVideo.videoKey,
                set: { name, thumbKey, durationSec },
            });

            console.log(`✓ ${n}. ${name}`);
            imported++;
        } catch (err) {
            failed++;
            console.error(`✗ ${n}. ${name}`, err instanceof Error ? err.message : err);
        }
    }
} finally {
    await rm(tmp, { recursive: true, force: true });
}

console.log(
    dryRun
        ? `Dry run finished: ${entries.length} processed, ${failed} failed.`
        : `Imported ${imported}/${entries.length}, ${failed} failed.`,
);

process.exit(failed > 0 ? 1 : 0);

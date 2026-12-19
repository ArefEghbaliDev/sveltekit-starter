import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getDb } from "./client.ts";
import { category, publicMovement, publicVideo } from "./schema.ts";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");

/** Everything that is not a flag is the input file. */
const fileArg = args.find((arg) => !arg.startsWith("--"));
const file = fileArg ? path.resolve(fileArg) : fileURLToPath(new URL("../../../public-videos/movements.json", import.meta.url));

const CATEGORY_ALIASES: Record<string, string> = {
    "دورکننده‌های ران": "ابداکتور ران",
    "نزدیک‌کننده‌های ران": "اداکتور ران",
};

type RawMovement = { name: string; category: string };

const raw = JSON.parse(await readFile(file, "utf8")) as {
    movements?: Record<string, RawMovement>;
};

if (!raw.movements || typeof raw.movements !== "object") {
    console.error(`${file} is missing a "movements" object.`);
    process.exit(1);
}

const entries = Object.entries(raw.movements).map(([key, value]) => ({
    number: Number(key),
    name: value?.name?.trim() ?? "",
    category: value?.category?.trim() ?? "",
}));

if (entries.length === 0) {
    console.error(`No movements found in ${file}.`);
    process.exit(1);
}

const db = getDb();
const [categoryRows, videoRows] = await Promise.all([
    db.select({ id: category.id, name: category.name }).from(category),
    db.select({ id: publicVideo.id, videoKey: publicVideo.videoKey }).from(publicVideo),
]);

if (categoryRows.length === 0) {
    console.error("No categories found. Run `vp run db:seed` first.");
    process.exit(1);
}
if (videoRows.length === 0) {
    console.error("No public videos found. Run `vp run db:seed:public-videos` first.");
    process.exit(1);
}

const categoryByName = new Map(categoryRows.map((row) => [row.name, row.id]));
const videoByKey = new Map(videoRows.map((row) => [row.videoKey, row.id]));

let imported = 0;
let failed = 0;

for (const entry of entries.sort((a, b) => a.number - b.number)) {
    try {
        if (!Number.isInteger(entry.number) || entry.number <= 0) {
            throw new Error("invalid movement number");
        }
        if (!entry.name) throw new Error("empty movement name");

        const categoryName = CATEGORY_ALIASES[entry.category] ?? entry.category;
        const categoryId = categoryByName.get(categoryName);
        if (!categoryId) throw new Error(`unknown category "${entry.category}"`);

        const videoKey = `public/${entry.number}/video.mp4`;
        const publicVideoId = videoByKey.get(videoKey);
        if (!publicVideoId) throw new Error(`missing public video ${videoKey}`);

        if (dryRun) {
            console.log(`[dry] ${entry.number}. ${entry.name} -> ${categoryName}`);
            imported++;
            continue;
        }

        await db
            .insert(publicMovement)
            .values({
                number: entry.number,
                name: entry.name,
                publicVideoId,
                categoryId,
            })
            .onConflictDoUpdate({
                target: publicMovement.number,
                set: { name: entry.name, publicVideoId, categoryId },
            });

        console.log(`✓ ${entry.number}. ${entry.name}`);
        imported++;
    } catch (err) {
        failed++;
        console.error(`✗ ${entry.number}. ${entry.name || "(no name)"}`, err instanceof Error ? err.message : err);
    }
}

console.log(
    dryRun
        ? `Dry run finished: ${imported}/${entries.length} valid, ${failed} failed.`
        : `Imported ${imported}/${entries.length}, ${failed} failed.`,
);

process.exit(failed > 0 ? 1 : 0);

import { workoutMovementStatusSchema, type WorkoutMovementStatus } from "./types.ts";

/** Keeps legacy or unexpected status values from breaking the workout screens. */
export function toMovementStatus(value: string): WorkoutMovementStatus {
    const parsed = workoutMovementStatusSchema.safeParse(value);
    return parsed.success ? parsed.data : "not_started";
}

/** Formats seconds as `mm:ss`, or `h:mm:ss` once the timer passes an hour. */
export function formatDuration(totalSeconds: number): string {
    const seconds = Math.max(0, Math.floor(totalSeconds));
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const rest = seconds % 60;
    const pad = (value: number) => String(value).padStart(2, "0");

    return hours > 0 ? `${hours}:${pad(minutes)}:${pad(rest)}` : `${pad(minutes)}:${pad(rest)}`;
}

export type MovementBlock<T> = { kind: "single"; movement: T } | { kind: "superset"; group: number; movements: T[] };

/**
 * Collapses consecutive movements of the same `supersetGroup` into one block, so
 * the session lists can render a superset as a single grouped card. Members of a
 * group are consecutive by validation, but a new run is still treated as its own
 * block to keep the session order intact.
 */
export function groupMovementsBySuperset<T extends { supersetGroup: number | null }>(movements: T[]): MovementBlock<T>[] {
    const blocks: MovementBlock<T>[] = [];

    for (const movement of movements) {
        const group = movement.supersetGroup;
        const last = blocks.at(-1);

        if (group === null) {
            blocks.push({ kind: "single", movement });
        } else if (last?.kind === "superset" && last.group === group) {
            last.movements.push(movement);
        } else {
            blocks.push({ kind: "superset", group, movements: [movement] });
        }
    }

    return blocks;
}

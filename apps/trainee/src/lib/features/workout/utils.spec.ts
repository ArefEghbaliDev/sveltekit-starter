import { describe, expect, it } from "vite-plus/test";
import { formatDuration, groupMovementsBySuperset, toMovementStatus } from "./utils.ts";

describe("toMovementStatus", () => {
    it("keeps known statuses", () => {
        expect(toMovementStatus("not_started")).toBe("not_started");
        expect(toMovementStatus("in_progress")).toBe("in_progress");
        expect(toMovementStatus("completed")).toBe("completed");
    });

    it("falls back to not_started for legacy values", () => {
        expect(toMovementStatus("done")).toBe("not_started");
        expect(toMovementStatus("")).toBe("not_started");
    });
});

describe("formatDuration", () => {
    it("formats minutes and seconds", () => {
        expect(formatDuration(0)).toBe("00:00");
        expect(formatDuration(65)).toBe("01:05");
        expect(formatDuration(3599)).toBe("59:59");
    });

    it("adds hours once the timer passes an hour", () => {
        expect(formatDuration(3600)).toBe("1:00:00");
        expect(formatDuration(3661)).toBe("1:01:01");
    });

    it("never shows negative values", () => {
        expect(formatDuration(-5)).toBe("00:00");
    });
});

describe("groupMovementsBySuperset", () => {
    const movement = (id: string, supersetGroup: number | null = null) => ({
        id,
        supersetGroup,
    });

    it("returns no blocks for an empty session", () => {
        expect(groupMovementsBySuperset([])).toEqual([]);
    });

    it("keeps normal movements as single blocks", () => {
        const blocks = groupMovementsBySuperset([movement("a"), movement("b")]);
        expect(blocks.map((block) => block.kind)).toEqual(["single", "single"]);
    });

    it("collapses consecutive members of one group", () => {
        const blocks = groupMovementsBySuperset([movement("a"), movement("b", 1), movement("c", 1)]);

        expect(blocks).toEqual([
            { kind: "single", movement: movement("a") },
            {
                kind: "superset",
                group: 1,
                movements: [movement("b", 1), movement("c", 1)],
            },
        ]);
    });

    it("keeps two supersets in one session apart", () => {
        const blocks = groupMovementsBySuperset([
            movement("a", 1),
            movement("b", 1),
            movement("c"),
            movement("d", 2),
            movement("e", 2),
        ]);

        expect(blocks.map((block) => block.kind)).toEqual(["superset", "single", "superset"]);
    });

    it("starts a new block when a group number repeats after another movement", () => {
        const blocks = groupMovementsBySuperset([
            movement("a", 1),
            movement("b", 1),
            movement("c"),
            movement("d", 1),
            movement("e", 1),
        ]);

        expect(blocks.map((block) => block.kind)).toEqual(["superset", "single", "superset"]);
    });
});

import { describe, expect, it } from "vite-plus/test";
import { currentSessionNumber, dayName, getExperienceLabel, progressPercent } from "./utils.ts";

describe("dayName", () => {
    it("maps the Persian week from Saturday", () => {
        expect(dayName(1)).toBe("شنبه");
        expect(dayName(7)).toBe("جمعه");
    });

    it("falls back for unknown days", () => {
        expect(dayName(0)).toBe("—");
        expect(dayName(8)).toBe("—");
    });
});

describe("progressPercent", () => {
    it("returns 0 without sessions", () => {
        expect(progressPercent({ totalSessions: 0, reachedSessions: 0 })).toBe(0);
    });

    it("rounds and caps at 100", () => {
        expect(progressPercent({ totalSessions: 3, reachedSessions: 1 })).toBe(33);
        expect(progressPercent({ totalSessions: 3, reachedSessions: 2 })).toBe(67);
        expect(progressPercent({ totalSessions: 3, reachedSessions: 4 })).toBe(100);
    });
});

describe("currentSessionNumber", () => {
    it("returns the next session, or null when the plan is done", () => {
        expect(currentSessionNumber({ totalSessions: 5, reachedSessions: 0 })).toBe(1);
        expect(currentSessionNumber({ totalSessions: 5, reachedSessions: 4 })).toBe(5);
        expect(currentSessionNumber({ totalSessions: 5, reachedSessions: 5 })).toBeNull();
        expect(currentSessionNumber({ totalSessions: 0, reachedSessions: 0 })).toBeNull();
    });
});

describe("getExperienceLabel", () => {
    it("translates known levels", () => {
        expect(getExperienceLabel("beginner")).toBe("تازه کار");
        expect(getExperienceLabel("intermediate")).toBe("سطح متوسط");
        expect(getExperienceLabel("professional")).toBe("حرفه ای");
    });

    it("passes unknown values through", () => {
        expect(getExperienceLabel("expert")).toBe("expert");
    });
});

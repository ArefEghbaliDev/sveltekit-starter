import { describe, expect, it } from "vite-plus/test";
import { normalizePersian } from "./utils.ts";

describe("normalizePersian", () => {
    it("converts Farsi digits to ASCII so the phone validation passes", () => {
        const result = normalizePersian("۰۹۱۲۳۴۵۶۷۸۹");
        expect(result).toBe("09123456789");
        expect(result).toMatch(/^09\d{9}$/);
    });

    it("converts Arabic-Indic digits to ASCII", () => {
        expect(normalizePersian("٠٩١٢٣٤٥٦٧٨٩")).toBe("09123456789");
    });

    it("converts Farsi digits in an OTP code", () => {
        const result = normalizePersian("۱۲۳۴۵۶");
        expect(result).toBe("123456");
        expect(result).toMatch(/^\d{6}$/);
    });

    it("converts Arabic ي and ك to Persian ی and ک", () => {
        expect(normalizePersian("\u0639\u0644\u064A \u0643\u0631\u064A\u0645\u064A")).toBe("علی کریمی");
    });

    it("converts mixed-script digits", () => {
        expect(normalizePersian("۰۹12٣٤")).toBe("091234");
    });

    it("leaves English text and empty string unchanged", () => {
        expect(normalizePersian("John123")).toBe("John123");
        expect(normalizePersian("")).toBe("");
    });

    it("preserves ZWNJ and spacing", () => {
        expect(normalizePersian("می\u200Cخواهم ۱۲")).toBe("می\u200Cخواهم 12");
    });
});

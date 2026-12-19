const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

export function parseMeasurement(value: string) {
    const normalized = value
        .trim()
        .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
        // Some mobile numeric keyboards emit a non-dot decimal separator
        .replace(/[٫,]/g, ".");

    return normalized === "" ? Number.NaN : Number(normalized);
}

export const experienceOptions = [
    { value: "beginner", label: "مبتدی" },
    { value: "intermediate", label: "میانی" },
    { value: "professional", label: "حرفه‌ای" },
] as const;

export function experienceLabel(value: string) {
    return experienceOptions.find((option) => option.value === value)?.label ?? value;
}

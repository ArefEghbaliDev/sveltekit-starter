import { heightRange, weightRange } from "@fitness/schema";
import { z } from "zod/v4";

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

/** Converts a measurement typed on a mobile keyboard into a number. */
export function parseMeasurement(value: string): number {
    const normalized = value
        .trim()
        .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
        .replace(/[٫,]/g, ".");

    return normalized === "" ? Number.NaN : Number(normalized);
}

export const traineeProfileUpdateSchema = z.object({
    name: z.string().trim().min(2, "نام باید حداقل ۲ حرف باشد").max(50, "نام حداکثر ۵۰ حرف است"),
    height: z
        .string()
        .trim()
        .min(1, "قد را وارد کن")
        .refine((value) => {
            const height = parseMeasurement(value);
            return Number.isFinite(height) && height >= heightRange.min && height <= heightRange.max;
        }, "قد باید بین ۱۰۰ تا ۲۵۰ سانتی‌متر باشد"),
    weight: z
        .string()
        .trim()
        .min(1, "وزن را وارد کن")
        .refine((value) => {
            const weight = parseMeasurement(value);
            return Number.isFinite(weight) && weight >= weightRange.min && weight <= weightRange.max;
        }, "وزن باید بین ۳۰ تا ۳۰۰ کیلوگرم باشد"),
});

export type TraineeProfileUpdateInput = z.infer<typeof traineeProfileUpdateSchema>;

export type TraineeProfileCoach = {
    name: string;
    image: string | null;
    rank: number | null;
};

export type TraineeProfile = {
    name: string;
    phoneNumber: string | null;
    image: string | null;
    height: number | null;
    weight: number | null;
    province: string;
    city: string;
    createdAt: Date;
    coach: TraineeProfileCoach | null;
};

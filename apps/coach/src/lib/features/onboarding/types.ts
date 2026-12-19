import { z } from "zod/v4";

const TELEGRAM_MESSAGE = "آیدی تلگرام معتبر نیست؛ ۵ تا ۳۲ کاراکتر، فقط حرف، عدد و _";
const WHATSAPP_MESSAGE = "شماره واتساپ معتبر نیست؛ شماره را با کد کشور وارد کنید (مثل +989123456789)";

function normalizeTelegramUsername(value: string): string {
    return value
        .trim()
        .replace(/^(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\//i, "")
        .replace(/^@+/, "")
        .replace(/[?#].*$/, "")
        .replace(/\/+$/, "")
        .toLowerCase();
}

function normalizeWhatsappPhone(value: string): string {
    const latin = value
        .trim()
        .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
        .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
        .replace(/[\s\-().]/g, "");

    if (latin.startsWith("+")) return latin;
    if (latin.startsWith("00")) return `+${latin.slice(2)}`;
    if (latin.startsWith("0")) return `+98${latin.slice(1)}`; // Iranian national format
    if (/^9\d{9}$/.test(latin)) return `+98${latin}`; // Iranian mobile without the leading 0
    return `+${latin}`;
}

export const coachOnboardingSchema = z.object({
    description: z.string().trim().min(20, "درباره خودت حداقل ۲۰ کاراکتر بنویس").max(1000, "توضیحات حداکثر ۱۰۰۰ کاراکتر است"),
    subscriptionId: z.uuid("پلن انتخابی معتبر نیست"),
    telegramUsername: z
        .string()
        .trim()
        .transform((value) => (value === "" ? undefined : normalizeTelegramUsername(value)))
        .pipe(
            z.union([
                z.undefined(),
                z
                    .string()
                    .min(5, TELEGRAM_MESSAGE)
                    .max(32, TELEGRAM_MESSAGE)
                    .regex(/^[a-z][a-z0-9_]*[a-z0-9]$/, TELEGRAM_MESSAGE),
            ]),
        )
        .optional(),
    whatsappPhone: z
        .string()
        .trim()
        .transform((value) => (value === "" ? undefined : normalizeWhatsappPhone(value)))
        .pipe(
            z.union([
                z.undefined(),
                z
                    .string()
                    .regex(/^\+[1-9]\d{7,14}$/, WHATSAPP_MESSAGE)
                    .transform((value) => value.slice(1)), // store digits only, for wa.me links
            ]),
        )
        .optional(),
});

export const changeSubscriptionSchema = z.object({
    subscriptionId: z.uuid("پلن انتخابی معتبر نیست"),
});

export const planDurationOrder = ["trial", "one_month", "three_months", "one_year"] as const;

export type PlanDuration = (typeof planDurationOrder)[number];

export const planDurationDays: Record<PlanDuration, number> = {
    trial: 7,
    one_month: 30,
    three_months: 90,
    one_year: 365,
};

export const planDurationMeta: Record<PlanDuration, { title: string; hint: string }> = {
    trial: {
        title: "۷ روز رایگان",
        hint: "بدون پرداخت همه امکانات را امتحان کن",
    },
    one_month: {
        title: "اشتراک ۱ ماهه",
        hint: "مناسب شروع و آشنایی با پنل",
    },
    three_months: {
        title: "اشتراک ۳ ماهه",
        hint: "برای مربیانی که ثبات می‌خواهند",
    },
    one_year: {
        title: "اشتراک ۱ ساله",
        hint: "اقتصادی‌ترین انتخاب برای یک سال کامل",
    },
};

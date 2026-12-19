import { z } from "zod/v4";

const phone_number = z
    .string()
    .trim()
    .regex(/^09\d{9}$/, "شماره موبایل معتبر وارد کنید");

const otp_code = z
    .string()
    .trim()
    .regex(/^\d{6}$/, "کد تأیید ۶ رقمی است");

const password = z.string().min(1, "رمز عبور را وارد کنید").max(72, "رمز عبور حداکثر ۷۲ کاراکتر است");

// Phone numbers are stored and entered locally (`0912...`).
export const loginSchema = z.object({
    phone_number,
    password,
});

// Stored lowercased so the unique index treats `A@b.com` and `a@b.com` as
// one account. `@user.invalid` addresses belong to phone accounts (their
// synthetic email) and must never be usable on the email tab.
const email = z
    .string()
    .trim()
    .toLowerCase()
    .email("ایمیل معتبر وارد کنید")
    .refine((value) => !value.endsWith("@user.invalid"), "ایمیل معتبر وارد کنید");

export const loginWithEmailSchema = z.object({
    email,
    password,
});

const signupFields = {
    first_name: z.string().trim().min(1, "نام را وارد کنید").max(50, "نام حداکثر ۵۰ کاراکتر است"),
    last_name: z.string().trim().min(1, "نام خانوادگی را وارد کنید").max(50, "نام خانوادگی حداکثر ۵۰ کاراکتر است"),
    password,
    gender: z.enum(["male", "female"]),
    province: z.string().min(1, { error: "استان اجباری است" }),
    city: z.string().min(1, { error: "شهر اجباری است" }),
    user_type: z.enum(["coach", "trainee"]),
};

export const signupSchema = z.object({
    ...signupFields,
    phone_number,
});

export const signupWithEmailSchema = z.object({
    ...signupFields,
    email,
});

export const resendSignupOtpSchema = z.object({
    phone_number,
});

export const resendEmailSignupOtpSchema = z.object({
    email,
});

export const verifySignupOtpSchema = signupSchema.extend({
    code: otp_code,
});

export const verifyEmailSignupOtpSchema = signupWithEmailSchema.extend({
    code: otp_code,
});

export const requestPasswordResetSchema = z.object({
    phone_number,
});

export const requestEmailPasswordResetSchema = z.object({
    email,
});

export const verifyPasswordResetOtpSchema = z.object({
    phone_number,
    code: otp_code,
});

export const verifyEmailPasswordResetOtpSchema = z.object({
    email,
    code: otp_code,
});

export const resetPasswordSchema = z.object({
    phone_number,
    token: z.string().min(1),
    password,
});

export const resetPasswordWithEmailSchema = z.object({
    email,
    token: z.string().min(1),
    password,
});

export type LoginInput = z.infer<typeof loginSchema>;
export type LoginWithEmailInput = z.infer<typeof loginWithEmailSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type SignupWithEmailInput = z.infer<typeof signupWithEmailSchema>;
export type VerifySignupOtpInput = z.infer<typeof verifySignupOtpSchema>;
export type VerifyEmailSignupOtpInput = z.infer<typeof verifyEmailSignupOtpSchema>;
export type RequestPasswordResetInput = z.infer<typeof requestPasswordResetSchema>;
export type RequestEmailPasswordResetInput = z.infer<typeof requestEmailPasswordResetSchema>;
export type VerifyPasswordResetOtpInput = z.infer<typeof verifyPasswordResetOtpSchema>;
export type VerifyEmailPasswordResetOtpInput = z.infer<typeof verifyEmailPasswordResetOtpSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ResetPasswordWithEmailInput = z.infer<typeof resetPasswordWithEmailSchema>;

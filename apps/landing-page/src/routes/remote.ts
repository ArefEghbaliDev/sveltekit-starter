import { form } from "$app/server";
import { invalid, redirect } from "@sveltejs/kit";
import { and, eq, gte, sql, type SQL } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { timingSafeEqual } from "node:crypto";
import {
    loginSchema,
    loginWithEmailSchema,
    requestEmailPasswordResetSchema,
    requestPasswordResetSchema,
    resendEmailSignupOtpSchema,
    resendSignupOtpSchema,
    resetPasswordSchema,
    resetPasswordWithEmailSchema,
    signupSchema,
    signupWithEmailSchema,
    verifyEmailPasswordResetOtpSchema,
    verifyEmailSignupOtpSchema,
    verifyPasswordResetOtpSchema,
    verifySignupOtpSchema,
} from "@fitness/schema";
import { getDb, user, account, verification, coach, trainee, session } from "@fitness/db";
import { COACH_APP_URL, TRAINEE_APP_URL } from "$app/env/private";
import { auth, getTempEmail } from "../lib/server/auth";

const CODE_ALPHABET = "2346789abcdefghjkmnpqrstuvwxyz";
const CODE_LENGTH = 6;
const CODE_MAX_ATTEMPTS = 5;
const OTP_COOLDOWN_MS = 60_000;
const RESET_TICKET_TTL_MS = 10 * 60_000;
const RESET_TICKET_PREFIX = "password-reset-ticket:";

function generateCoachCode(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
    return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

function generateResetToken(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function otpErrorMessage(e: unknown): string {
    const error = e as { body?: { code?: string }; code?: string };
    const code = error.body?.code ?? error.code;
    if (code === "OTP_EXPIRED" || code === "OTP_NOT_FOUND") return "کد تأیید منقضی شده است، کد جدید بگیرید";
    if (code === "TOO_MANY_ATTEMPTS") return "تعداد تلاش‌ها بیش از حد مجاز است، کد جدید بگیرید";
    return "کد تأیید نادرست است";
}

async function findUserByPhone(phoneNumber: string) {
    const [existing] = await getDb().select({ id: user.id }).from(user).where(eq(user.phoneNumber, phoneNumber)).limit(1);
    return existing;
}

async function isPhoneAvailable(phoneNumber: string): Promise<boolean> {
    return !(await findUserByPhone(phoneNumber));
}

async function findUserByEmail(email: string) {
    const [existing] = await getDb().select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1);
    return existing;
}

async function isEmailAvailable(email: string): Promise<boolean> {
    return !(await findUserByEmail(email));
}

// Send an OTP at most once per minute per identifier and scope. The check
// lives in the DB so hitting the remote function directly cannot be used to
// spam SMS or email.
async function sendOtpWithCooldown(scope: "signup" | "reset", identifier: string, send: () => Promise<unknown>) {
    const db = getDb();
    const cooldownId = `${scope}-otp-cooldown:${identifier}`;

    const [recent] = await db
        .select({ id: verification.id })
        .from(verification)
        .where(and(eq(verification.identifier, cooldownId), gte(verification.expiresAt, new Date())))
        .limit(1);
    if (recent) return;

    await db.insert(verification).values({
        id: crypto.randomUUID(),
        identifier: cooldownId,
        value: "1",
        expiresAt: new Date(Date.now() + OTP_COOLDOWN_MS),
    });

    try {
        await send();
    } catch (e) {
        // Let the user retry immediately if the message could not be sent.
        await db.delete(verification).where(eq(verification.identifier, cooldownId));
        throw e;
    }
}

function sendPhoneOtp(scope: "signup" | "reset", phoneNumber: string) {
    return sendOtpWithCooldown(scope, phoneNumber, () => auth.api.sendPhoneNumberOTP({ body: { phoneNumber } }));
}

function sendEmailOtp(scope: "signup" | "reset", email: string, type: "sign-in" | "forget-password") {
    return sendOtpWithCooldown(scope, email, () => auth.api.sendVerificationOTP({ body: { email, type } }));
}

// Create the user, their credential account, and their coach/trainee row in
// one transaction. Used by both the phone and email signup flows.
async function createUserAndRole(data: {
    name: string;
    email: string;
    emailVerified: boolean;
    phoneNumber: string | null;
    phoneNumberVerified: boolean;
    password: string;
    user_type: "coach" | "trainee";
    gender: "male" | "female";
    province: string;
    city: string;
}): Promise<string> {
    const db = getDb();
    const userId = crypto.randomUUID();
    const password = await hashPassword(data.password);

    await db.transaction(async (tx) => {
        await tx.insert(user).values({
            id: userId,
            name: data.name,
            email: data.email,
            emailVerified: data.emailVerified,
            phoneNumber: data.phoneNumber,
            phoneNumberVerified: data.phoneNumberVerified,
        });
        await tx.insert(account).values({
            id: crypto.randomUUID(),
            userId,
            accountId: userId,
            providerId: "credential",
            password,
        });

        if (data.user_type === "coach") {
            let attempts = 0;
            while (true) {
                try {
                    await tx.insert(coach).values({
                        id: userId,
                        code: generateCoachCode(),
                        province: data.province,
                        city: data.city,
                    });
                    break;
                } catch {
                    if (++attempts >= CODE_MAX_ATTEMPTS) throw new Error("Could not generate unique coach code");
                }
            }
        } else {
            await tx.insert(trainee).values({
                id: userId,
                gender: data.gender,
                province: data.province,
                city: data.city,
            });
        }
    });

    return userId;
}

// Validate the details and send an OTP. The account is only created in
// verifySignupOtp after the code is confirmed.
export const requestSignupOtp = form(signupSchema, async (data, issue) => {
    const phoneNumber = data.phone_number;
    if (!(await isPhoneAvailable(phoneNumber))) invalid(issue.phone_number("این شماره موبایل قبلاً ثبت شده است"));

    try {
        await sendPhoneOtp("signup", phoneNumber);
    } catch (e) {
        console.error("Sending signup OTP failed", phoneNumber, e);
        invalid("ارسال کد تأیید با خطا مواجه شد، دوباره تلاش کنید");
    }

    return { phoneNumber };
});

export const resendSignupOtp = form(resendSignupOtpSchema, async (data) => {
    const phoneNumber = data.phone_number;
    // Form-level error because the phone field is hidden in this step.
    if (!(await isPhoneAvailable(phoneNumber))) invalid("این شماره موبایل قبلاً ثبت شده است");

    try {
        await sendPhoneOtp("signup", phoneNumber);
    } catch (e) {
        console.error("Resending signup OTP failed", phoneNumber, e);
        invalid("ارسال کد تأیید با خطا مواجه شد، دوباره تلاش کنید");
    }

    return { phoneNumber };
});

export const verifySignupOtp = form(verifySignupOtpSchema, async (data, issue) => {
    const phoneNumber = data.phone_number;
    // Form-level error because the phone field is hidden in this step.
    if (!(await isPhoneAvailable(phoneNumber))) invalid("این شماره موبایل قبلاً ثبت شده است");

    let verified = false;
    try {
        const result = await auth.api.consumePhoneNumberOTP({
            body: { phoneNumber, code: data.code },
        });
        verified = result.status;
    } catch (e) {
        invalid(issue.code(otpErrorMessage(e)));
    }
    if (!verified) invalid(issue.code("کد تأیید نادرست است"));

    try {
        await createUserAndRole({
            name: `${data.first_name} ${data.last_name}`,
            email: getTempEmail(phoneNumber),
            emailVerified: false,
            phoneNumber,
            phoneNumberVerified: true,
            password: data.password,
            user_type: data.user_type,
            gender: data.gender,
            province: data.province,
            city: data.city,
        });
    } catch (e) {
        console.error("Signup failed", phoneNumber, e);
        invalid("ثبت نام با خطا مواجه شد، دوباره تلاش کنید");
    }

    // Create the session so the user is signed in after signup. The
    // sveltekitCookies plugin writes the session cookie on this response.
    try {
        await auth.api.signInPhoneNumber({
            body: {
                phoneNumber,
                password: data.password,
                rememberMe: true,
            },
        });
    } catch (e) {
        console.error("Auto sign-in after signup failed", phoneNumber, e);
        redirect(303, "/login");
    }

    const target = data.user_type === "coach" ? `${COACH_APP_URL}/onboarding` : `${TRAINEE_APP_URL}/`;
    redirect(303, target, { external: [TRAINEE_APP_URL, COACH_APP_URL] });
});

// better-auth's checkVerificationOTP requires an existing user row, which
// the email signup flow doesn't have yet (the account is created only after
// the code is confirmed), so verify the OTP against the verification row
// that auth.api.sendVerificationOTP created. Its identifier is
// "<type>-otp-<lowercased email>" and its value is "<otp>:<failed attempts>"
// stored in plain text (no storeOTP option is configured).
type EmailOtpCheck = "ok" | "expired" | "too-many" | "wrong";

async function verifySignupEmailOtp(email: string, code: string): Promise<EmailOtpCheck> {
    const db = getDb();
    const identifier = `sign-in-otp-${email.toLowerCase()}`;
    const [record] = await db
        .select({ id: verification.id, value: verification.value, expiresAt: verification.expiresAt })
        .from(verification)
        .where(eq(verification.identifier, identifier))
        .limit(1);
    if (!record) return "expired";
    if (record.expiresAt.getTime() < Date.now()) {
        await db.delete(verification).where(eq(verification.id, record.id));
        return "expired";
    }
    const separator = record.value.lastIndexOf(":");
    const stored = separator === -1 ? record.value : record.value.slice(0, separator);
    const attempts = separator === -1 ? 0 : parseInt(record.value.slice(separator + 1), 10) || 0;
    if (attempts >= CODE_MAX_ATTEMPTS) return "too-many";
    const encoder = new TextEncoder();
    const expected = encoder.encode(stored);
    const given = encoder.encode(code);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
        await db
            .update(verification)
            .set({ value: sql`${stored}:${attempts + 1}` })
            .where(eq(verification.id, record.id));
        return "wrong";
    }
    await db.delete(verification).where(eq(verification.id, record.id));
    return "ok";
}

// Email signup mirrors the phone flow above: validate, send an OTP, and
// only create the account in verifyEmailSignupOtp once the code is confirmed.
export const requestEmailSignupOtp = form(signupWithEmailSchema, async (data, issue) => {
    const email = data.email;
    if (!(await isEmailAvailable(email))) invalid(issue.email("این ایمیل قبلاً ثبت شده است"));

    try {
        await sendEmailOtp("signup", email, "sign-in");
    } catch (e) {
        console.error("Sending signup OTP failed", email, e);
        invalid("ارسال کد تأیید با خطا مواجه شد، دوباره تلاش کنید");
    }

    return { email };
});

export const resendEmailSignupOtp = form(resendEmailSignupOtpSchema, async (data) => {
    const email = data.email;
    // Form-level error because the email field is hidden in this step.
    if (!(await isEmailAvailable(email))) invalid("این ایمیل قبلاً ثبت شده است");

    try {
        await sendEmailOtp("signup", email, "sign-in");
    } catch (e) {
        console.error("Resending signup OTP failed", email, e);
        invalid("ارسال کد تأیید با خطا مواجه شد، دوباره تلاش کنید");
    }

    return { email };
});

export const verifyEmailSignupOtp = form(verifyEmailSignupOtpSchema, async (data, issue) => {
    const email = data.email;
    // Form-level error because the email field is hidden in this step.
    if (!(await isEmailAvailable(email))) invalid("این ایمیل قبلاً ثبت شده است");

    const check = await verifySignupEmailOtp(email, data.code);
    if (check === "expired") invalid(issue.code("کد تأیید منقضی شده است، کد جدید بگیرید"));
    if (check === "too-many") invalid(issue.code("تعداد تلاش‌ها بیش از حد مجاز است، کد جدید بگیرید"));
    if (check !== "ok") invalid(issue.code("کد تأیید نادرست است"));

    try {
        await createUserAndRole({
            name: `${data.first_name} ${data.last_name}`,
            email,
            emailVerified: true,
            phoneNumber: null,
            phoneNumberVerified: false,
            password: data.password,
            user_type: data.user_type,
            gender: data.gender,
            province: data.province,
            city: data.city,
        });
    } catch (e) {
        console.error("Signup failed", email, e);
        invalid("ثبت نام با خطا مواجه شد، دوباره تلاش کنید");
    }

    // Create the session so the user is signed in after signup. The
    // sveltekitCookies plugin writes the session cookie on this response.
    try {
        await auth.api.signInEmail({
            body: {
                email,
                password: data.password,
                rememberMe: true,
            },
        });
    } catch (e) {
        console.error("Auto sign-in after signup failed", email, e);
        redirect(303, "/login");
    }

    const target = data.user_type === "coach" ? `${COACH_APP_URL}/onboarding` : `${TRAINEE_APP_URL}/`;
    redirect(303, target, { external: [TRAINEE_APP_URL, COACH_APP_URL] });
});

// Sign the user in, then send them to the app that matches their role.
export const login = form(loginSchema, async (data) => {
    const phoneNumber = data.phone_number;

    try {
        await auth.api.signInPhoneNumber({
            body: {
                phoneNumber,
                password: data.password,
                rememberMe: true,
            },
        });
    } catch (e) {
        // Same message for unknown numbers and wrong passwords so phone
        // numbers cannot be enumerated.
        console.error("Login failed", phoneNumber, e);
        invalid("شماره موبایل یا رمز عبور اشتباه است");
    }

    const [account] = await getDb()
        .select({ isCoach: coach.id, isTrainee: trainee.id })
        .from(user)
        .leftJoin(coach, eq(coach.id, user.id))
        .leftJoin(trainee, eq(trainee.id, user.id))
        .where(eq(user.phoneNumber, phoneNumber))
        .limit(1);

    if (!account?.isCoach && !account?.isTrainee) {
        console.error("Login failed: user has no coach or trainee row", phoneNumber);
        invalid("خطا در ورود، با پشتیبانی تماس بگیرید");
    }

    const target = account?.isCoach ? COACH_APP_URL : TRAINEE_APP_URL;
    redirect(303, target, { external: [TRAINEE_APP_URL, COACH_APP_URL] });
});

// Same as login, but with the email identifier.
export const loginWithEmail = form(loginWithEmailSchema, async (data) => {
    const email = data.email;

    try {
        await auth.api.signInEmail({
            body: {
                email,
                password: data.password,
                rememberMe: true,
            },
        });
    } catch (e) {
        // Same message for unknown addresses and wrong passwords so email
        // addresses cannot be enumerated.
        console.error("Login failed", email, e);
        invalid("ایمیل یا رمز عبور اشتباه است");
    }

    const [account] = await getDb()
        .select({ isCoach: coach.id, isTrainee: trainee.id })
        .from(user)
        .leftJoin(coach, eq(coach.id, user.id))
        .leftJoin(trainee, eq(trainee.id, user.id))
        .where(eq(user.email, email))
        .limit(1);

    if (!account?.isCoach && !account?.isTrainee) {
        console.error("Login failed: user has no coach or trainee row", email);
        invalid("خطا در ورود، با پشتیبانی تماس بگیرید");
    }

    const target = account?.isCoach ? COACH_APP_URL : TRAINEE_APP_URL;
    redirect(303, target, { external: [TRAINEE_APP_URL, COACH_APP_URL] });
});

// ── Password reset ───────────────────────────────────────────────────────────

export const requestPasswordResetOtp = form(requestPasswordResetSchema, async (data, issue) => {
    const phoneNumber = data.phone_number;
    if (!(await findUserByPhone(phoneNumber))) invalid(issue.phone_number("حسابی با این شماره موبایل یافت نشد"));

    try {
        await sendPhoneOtp("reset", phoneNumber);
    } catch (e) {
        console.error("Sending password reset OTP failed", phoneNumber, e);
        invalid("ارسال کد تأیید با خطا مواجه شد، دوباره تلاش کنید");
    }

    return { phoneNumber };
});

export const resendPasswordResetOtp = form(requestPasswordResetSchema, async (data) => {
    const phoneNumber = data.phone_number;
    // Form-level error because the phone field is hidden in this step.
    if (!(await findUserByPhone(phoneNumber))) invalid("حسابی با این شماره موبایل یافت نشد");

    try {
        await sendPhoneOtp("reset", phoneNumber);
    } catch (e) {
        console.error("Resending password reset OTP failed", phoneNumber, e);
        invalid("ارسال کد تأیید با خطا مواجه شد، دوباره تلاش کنید");
    }

    return { phoneNumber };
});

// Verify the OTP and issue a short-lived, single-use ticket that authorizes
// setting a new password. The OTP itself is consumed here.
export const verifyPasswordResetOtp = form(verifyPasswordResetOtpSchema, async (data, issue) => {
    const phoneNumber = data.phone_number;
    if (!(await findUserByPhone(phoneNumber))) invalid("حسابی با این شماره موبایل یافت نشد");

    let verified = false;
    try {
        const result = await auth.api.consumePhoneNumberOTP({
            body: { phoneNumber, code: data.code },
        });
        verified = result.status;
    } catch (e) {
        invalid(issue.code(otpErrorMessage(e)));
    }
    if (!verified) invalid(issue.code("کد تأیید نادرست است"));

    return { token: await issueResetTicket(phoneNumber) };
});

const RESET_EXPIRED_MESSAGE = "زمان بازیابی رمز عبور به پایان رسیده است، دوباره تلاش کنید";

// Issue a short-lived, single-use ticket for the given key (a phone number
// or `email:<address>`), replacing any previous ticket for that key.
async function issueResetTicket(key: string): Promise<string> {
    const token = generateResetToken();
    const identifier = `${RESET_TICKET_PREFIX}${key}`;

    await getDb().transaction(async (tx) => {
        await tx.delete(verification).where(eq(verification.identifier, identifier));
        await tx.insert(verification).values({
            id: crypto.randomUUID(),
            identifier,
            value: token,
            expiresAt: new Date(Date.now() + RESET_TICKET_TTL_MS),
        });
    });

    return token;
}

// Validate the ticket for `key`, then set a new password for the account
// matching `targetWhere`. Shared by the phone and email reset flows.
async function applyPasswordReset(key: string, token: string, targetWhere: SQL, newPassword: string): Promise<void> {
    const db = getDb();
    const identifier = `${RESET_TICKET_PREFIX}${key}`;

    const [ticket] = await db
        .select({ value: verification.value, expiresAt: verification.expiresAt })
        .from(verification)
        .where(eq(verification.identifier, identifier))
        .limit(1);
    if (!ticket || ticket.expiresAt.getTime() < Date.now()) invalid(RESET_EXPIRED_MESSAGE);

    const encoder = new TextEncoder();
    const expected = encoder.encode(ticket.value);
    const given = encoder.encode(token);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) invalid(RESET_EXPIRED_MESSAGE);

    const [target] = await db
        .select({ userId: user.id, accountId: account.id })
        .from(user)
        .innerJoin(account, and(eq(account.userId, user.id), eq(account.providerId, "credential")))
        .where(targetWhere)
        .limit(1);
    if (!target) invalid("بازیابی رمز عبور با خطا مواجه شد، دوباره تلاش کنید");

    const password = await hashPassword(newPassword);
    try {
        await db.transaction(async (tx) => {
            await tx.update(account).set({ password }).where(eq(account.id, target.accountId));
            await tx.delete(verification).where(eq(verification.identifier, identifier));
            // A password change signs every device out.
            await tx.delete(session).where(eq(session.userId, target.userId));
        });
    } catch (e) {
        console.error("Password reset failed", key, e);
        invalid("بازیابی رمز عبور با خطا مواجه شد، دوباره تلاش کنید");
    }
}

export const resetPassword = form(resetPasswordSchema, async (data) => {
    await applyPasswordReset(data.phone_number, data.token, eq(user.phoneNumber, data.phone_number), data.password);

    return { ok: true as const };
});

// ── Password reset by email ──────────────────────────────────────────────────

export const requestEmailPasswordResetOtp = form(requestEmailPasswordResetSchema, async (data, issue) => {
    const email = data.email;
    if (!(await findUserByEmail(email))) invalid(issue.email("حسابی با این ایمیل یافت نشد"));

    try {
        await sendEmailOtp("reset", email, "forget-password");
    } catch (e) {
        console.error("Sending password reset OTP failed", email, e);
        invalid("ارسال کد تأیید با خطا مواجه شد، دوباره تلاش کنید");
    }

    return { email };
});

export const resendEmailPasswordResetOtp = form(requestEmailPasswordResetSchema, async (data) => {
    const email = data.email;
    // Form-level error because the email field is hidden in this step.
    if (!(await findUserByEmail(email))) invalid("حسابی با این ایمیل یافت نشد");

    try {
        await sendEmailOtp("reset", email, "forget-password");
    } catch (e) {
        console.error("Resending password reset OTP failed", email, e);
        invalid("ارسال کد تأیید با خطا مواجه شد، دوباره تلاش کنید");
    }

    return { email };
});

export const verifyEmailPasswordResetOtp = form(verifyEmailPasswordResetOtpSchema, async (data, issue) => {
    const email = data.email;
    if (!(await findUserByEmail(email))) invalid(issue.email("حسابی با این ایمیل یافت نشد"));

    let verified = false;
    try {
        const result = await auth.api.checkVerificationOTP({
            body: { email, otp: data.code, type: "forget-password" },
        });
        verified = result.success;
    } catch (e) {
        invalid(issue.code(otpErrorMessage(e)));
    }
    if (!verified) invalid(issue.code("کد تأیید نادرست است"));

    return { token: await issueResetTicket(`email:${email}`) };
});

export const resetPasswordWithEmail = form(resetPasswordWithEmailSchema, async (data) => {
    await applyPasswordReset(`email:${data.email}`, data.token, eq(user.email, data.email), data.password);

    return { ok: true as const };
});

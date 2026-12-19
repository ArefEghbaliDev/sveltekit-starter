import { BETTER_AUTH_SECRET, COACH_APP_URL, COOKIE_DOMAIN, TRAINEE_APP_URL } from "$app/env/private";
import { AUTH_URL } from "$app/env/public";
import { betterAuth } from "better-auth/minimal";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { sveltekitCookies } from "better-auth/svelte-kit";
import { getRequestEvent } from "$app/server";
import { getDb, user, session, account, verification } from "@fitness/db";
import { emailOTP, phoneNumber } from "better-auth/plugins";
import { dev } from "$app/env";
import { sendOtp } from "./sms.ts";
import { sendEmailOtp } from "./email.ts";

export const getTempEmail = (normalizedPhone: string) => `${normalizedPhone.replace(/\D/g, "")}@user.invalid`;

export const auth = betterAuth({
    baseURL: AUTH_URL,
    advanced: {
        crossSubDomainCookies: {
            enabled: !dev,
            domain: COOKIE_DOMAIN,
        },
    },
    // In dev, also trust the env-configured origins so the apps work over the
    // LAN (root .env URLs) and not just on localhost.
    trustedOrigins: dev
        ? ["http://localhost:5173", "http://localhost:5174", "http://localhost:5175", AUTH_URL, COACH_APP_URL, TRAINEE_APP_URL]
        : [COACH_APP_URL, TRAINEE_APP_URL],
    secret: BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb(), {
        provider: "pg",
        schema: { user, session, account, verification },
    }),
    emailAndPassword: {
        enabled: true,
        // Users are created by the signup remote function, together with
        // their coach/trainee row, so the email sign-up endpoint stays off.
        disableSignUp: true,
    },
    // OTP is only used by our own signup remote functions, which call
    // auth.api.* directly. The public OTP endpoints would allow anonymous
    // SMS sending and OTP reset flows, so keep them off the router.
    disabledPaths: [
        "/phone-number/send-otp",
        "/phone-number/verify",
        "/phone-number/request-password-reset",
        "/phone-number/reset-password",
        "/email-otp/send-verification-otp",
        "/email-otp/check-verification-otp",
        "/email-otp/verify-email",
        "/email-otp/request-password-reset",
        "/email-otp/reset-password",
        "/email-otp/request-email-change",
        "/email-otp/change-email",
        "/sign-in/email-otp",
    ],
    plugins: [
        phoneNumber({
            sendOTP: ({ phoneNumber, code }) => sendOtp(phoneNumber, code),
            allowedAttempts: 5,
            expiresIn: 120,
        }),
        emailOTP({
            sendVerificationOTP: ({ email, otp }) => sendEmailOtp(email, otp),
            allowedAttempts: 5,
            expiresIn: 300,
        }),
        sveltekitCookies(getRequestEvent),
    ],
});

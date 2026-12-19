import { OTP_API_KEY } from "$app/env/private";

const OTP_API_URL = process.env.OTP_API_URL ?? "https://my.mrotp.ir/api/OTP/v1/setOTP";

// Placeholder SMS sender. Replace the body with the real provider integration.
export async function sendOtp(phoneNumber: string, code: string): Promise<void> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);

    if (process.env.NODE_ENV === "development") {
        console.log("CODE: ", code);
    }

    const data = new URLSearchParams({
        apiKey: OTP_API_KEY,
        mobile: phoneNumber,
        OTP: code,
        validTime: "5",
        type: "SMS",
    });

    try {
        await fetch(OTP_API_URL, {
            method: "POST",
            body: data,
            signal: controller.signal,
        });
    } catch (err) {
        console.log(err);
    } finally {
        clearTimeout(timeout);
    }
}

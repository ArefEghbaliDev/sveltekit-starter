const STUB_ORIGIN = (process.env.OTP_API_URL ?? "http://127.0.0.1:4010/api/OTP/v1/setOTP").replace(/\/api\/OTP\/.*$/, "");

function normalize(mobile: string): string {
    return mobile.replace(/\D/g, "");
}

/** Waits for the OTP stub to receive the latest code sent to this mobile. */
export async function latestOtp(mobile: string, timeoutMs = 10_000): Promise<string> {
    const deadline = Date.now() + timeoutMs;

    while (Date.now() < deadline) {
        const response = await fetch(`${STUB_ORIGIN}/__test/otp?mobile=${encodeURIComponent(normalize(mobile))}`);
        const data = (await response.json()) as { code: string | null };

        if (data.code) return data.code;

        await new Promise((resolve) => setTimeout(resolve, 100));
    }

    throw new Error(`No OTP was received for ${mobile}`);
}

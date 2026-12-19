import { RESEND_API_KEY } from "$app/env/private";
import { Resend } from "resend";

const resend = new Resend(RESEND_API_KEY);

export async function sendEmailOtp(email: string, code: string): Promise<void> {
    if (process.env.NODE_ENV === "development") {
        console.log("CODE: ", code, email);
    }

    const { error } = await resend.emails.send({
        from: "noreply@gymlab.ir",
        to: [email],
        subject: "ساخت حساب کاربری",
        template: {
            id: "b999f855-5235-49df-b4cd-49a35d05b3bf",
            variables: {
                VERIFICATION_CODE: code,
                EXPIRY_MINUTES: "5",
                APP_NAME: "Gymlab",
                YEAR: "1405",
            },
        },
    });

    if (error) {
        console.error({ error });
    }
}

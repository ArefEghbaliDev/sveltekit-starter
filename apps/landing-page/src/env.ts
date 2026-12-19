import { defineEnvVars } from "@sveltejs/kit/env";

export const variables = defineEnvVars({
    DATABASE_URL: { description: "The database connection string." },
    ORIGIN: {
        description: "The app origin (base URL), e.g. `https://gymlab.ir`.",
    },
    AUTH_URL: {
        public: true,
        description: "Public origin of this auth app, e.g. `https://gymlab.ir`.",
    },
    COACH_APP_URL: {
        description: "Public origin of the coach app, e.g. `https://coach.gymlab.ir`.",
    },
    TRAINEE_APP_URL: {
        description: "Public origin of the trainee app, e.g. `https://app.gymlab.ir`.",
    },
    COOKIE_DOMAIN: {
        description: "Parent cookie domain shared by all apps, e.g. `.gymlab.ir`.",
    },
    BETTER_AUTH_SECRET: {
        description:
            "Secret used to sign tokens. For production use 32 characters generated with high entropy. See [Better Auth installation](https://www.better-auth.com/docs/installation).",
    },
    OTP_API_KEY: {
        description: "OTP api key",
    },
    RESEND_API_KEY: {
        description: "Resend api key",
    },
});

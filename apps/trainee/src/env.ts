import { defineEnvVars } from "@sveltejs/kit/env";

export const variables = defineEnvVars({
    AUTH_URL: {
        public: true,
        description: "Public origin of the landing/auth app, e.g. `https://gymlab.ir`.",
    },
    COACH_APP_URL: {
        description: "Public origin of the coach app, e.g. `https://coach.gymlab.ir`.",
    },
});

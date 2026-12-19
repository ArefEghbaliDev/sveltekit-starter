import { defineEnvVars } from "@sveltejs/kit/env";

export const variables = defineEnvVars({
    AUTH_URL: {
        public: true,
        description: "Public origin of the landing/auth app, e.g. `https://gymlab.ir`.",
    },
    TRAINEE_APP_URL: {
        description: "Public origin of the trainee app, e.g. `https://app.gymlab.ir`.",
    },
});

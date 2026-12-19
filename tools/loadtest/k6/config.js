// Shared settings for the k6 scripts. Override anything with `-e NAME=value`.

export const BASE = {
    landing: __ENV.LANDING_URL || "http://localhost:5173",
    coach: __ENV.COACH_URL || "http://localhost:5174",
    trainee: __ENV.TRAINEE_URL || "http://localhost:5175",
};

// Stage profiles, selected with `-e PROFILE=<name>` (default: smoke).
// VU counts stay small because the whole stack gets one CPU: the knee is
// expected well before the usual "hundreds of VUs" numbers.
export const PROFILES = {
    smoke: [{ duration: "30s", target: 1 }],
    baseline: [
        { duration: "30s", target: 2 },
        { duration: "2m", target: 2 },
    ],
    stress: [
        { duration: "1m", target: 2 },
        { duration: "5m", target: 20 },
        { duration: "3m", target: 20 },
        { duration: "1m", target: 40 },
        { duration: "2m", target: 2 },
    ],
};

// Pages a user visits. Keep these to real routes that render with the seeded
// accounts: every one needs an authenticated session unless listed under
// anonymous.
export const PAGES = {
    trainee: ["/", "/plan", "/workout", "/coach", "/profile", "/request-plan"],
    coach: ["/", "/trainees", "/plans", "/plan-requests", "/movements", "/profile", "/subscription"],
    anonymous: ["/", "/login"],
};

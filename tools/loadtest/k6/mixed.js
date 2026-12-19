// Mixed user-flow load test.
//
// Every VU is assigned a role by its VU number (60% trainee, 30% coach,
// 10% anonymous), logs in once with its own seeded account, then browses a
// random slice of that app's pages with human think time. Every 10th
// iteration it signs out and back in, which exercises the session writes in
// Postgres instead of only reads.
//
// Run with:  k6 run -e PROFILE=smoke tools/loadtest/k6/mixed.js

import http from "k6/http";
import { check, sleep } from "k6";
import { Rate } from "k6/metrics";
import { BASE, PAGES, PROFILES } from "./config.js";

const profile = __ENV.PROFILE || "smoke";
if (!PROFILES[profile]) {
    throw new Error(`Unknown PROFILE "${profile}". Use one of: ${Object.keys(PROFILES).join(", ")}`);
}

// Written by `vp run db:seed:loadtest` (see packages/db/src/seed-loadtest.ts).
const users = JSON.parse(open("../users.json"));

export const options = {
    // Keep the login cookie between iterations; a real user stays signed in.
    // k6 empties the VU cookie jar after every iteration by default.
    noCookiesReset: true,
    scenarios: {
        mixed: {
            executor: "ramping-vus",
            stages: PROFILES[profile],
            gracefulRampDown: "30s",
        },
    },
    thresholds: {
        http_req_failed: ["rate<0.02"],
        "http_req_duration{kind:page}": ["p(95)<1000"],
        checks: ["rate>0.99"],
        login_failed: ["rate<0.01"],
    },
};

const loginFailed = new Rate("login_failed");

// Module scope is per VU in k6, so these are that VU's own state.
let loggedIn = false;
let iterations = 0;

function roleForVu() {
    const slot = __VU % 10;
    if (slot < 6) return "trainee";
    if (slot < 9) return "coach";
    return "anonymous";
}

function login(role) {
    const pool = role === "coach" ? users.coaches : users.trainees;
    const phoneNumber = pool[(__VU - 1) % pool.length];

    const res = http.post(
        `${BASE.landing}/api/auth/sign-in/phone-number`,
        JSON.stringify({ phoneNumber, password: users.password, rememberMe: true }),
        {
            headers: { "Content-Type": "application/json", origin: BASE.landing },
            tags: { kind: "login" },
        },
    );

    const ok = check(res, { "login ok": (r) => r.status === 200 });
    loginFailed.add(!ok);
    loggedIn = ok;
}

function visit(base, path) {
    const res = http.get(`${base}${path}`, { tags: { kind: "page", page: path } });
    check(res, {
        "page status ok": (r) => r.status < 400,
        // k6 follows the auth redirect, so a dead session looks like a 200
        // login page. Catch it by the final URL.
        "page authenticated": (r) => !r.url.includes("/login"),
    });
}

function visitPublic(path) {
    const res = http.get(`${BASE.landing}${path}`, { tags: { kind: "page", page: path } });
    check(res, { "public page ok": (r) => r.status === 200 });
}

// Random sample without repeats.
function sample(list, count) {
    const copy = [...list];
    const picked = [];
    while (picked.length < count && copy.length > 0) {
        picked.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
    }
    return picked;
}

function browse(base, paths) {
    for (const path of sample(paths, 3 + Math.floor(Math.random() * 4))) {
        visit(base, path);
        sleep(1 + Math.random() * 2);
    }
}

export default function () {
    const role = roleForVu();
    iterations += 1;

    if (role === "anonymous") {
        for (const path of sample(PAGES.anonymous, 2)) {
            visitPublic(path);
            sleep(1 + Math.random() * 2);
        }
        sleep(2 + Math.random() * 3);
        return;
    }

    if (!loggedIn) login(role);

    if (role === "trainee") browse(BASE.trainee, PAGES.trainee);
    else browse(BASE.coach, PAGES.coach);

    // Periodic sign-out/sign-in: a real user leaves and comes back, and it
    // keeps the write path (session rows) in the mix.
    if (iterations % 10 === 0) {
        http.get(`${BASE.landing}/logout`, { tags: { kind: "logout" } });
        loggedIn = false;
    }

    sleep(2 + Math.random() * 3);
}

import { createServer } from "node:http";

// Test-only SMS provider stub. The landing app posts OTPs here when
// OTP_API_URL points at it, and Playwright reads them back from /__test/otp.
const PORT = Number(process.env.OTP_STUB_PORT ?? 4010);
const codes = new Map();

function normalize(mobile) {
    return String(mobile ?? "").replace(/\D/g, "");
}

const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", `http://127.0.0.1:${PORT}`);

    if (request.method === "POST" && url.pathname === "/api/OTP/v1/setOTP") {
        let body = "";
        for await (const chunk of request) body += chunk;

        const params = new URLSearchParams(body);
        const mobile = normalize(params.get("mobile"));
        const code = params.get("OTP") ?? "";

        if (mobile) codes.set(mobile, code);

        response.writeHead(200, { "content-type": "application/json" });
        response.end(JSON.stringify({ status: "ok" }));
        return;
    }

    if (url.pathname === "/__test/otp") {
        const mobile = normalize(url.searchParams.get("mobile"));

        if (request.method === "GET") {
            const code = codes.get(mobile) ?? null;
            response.writeHead(200, { "content-type": "application/json" });
            response.end(JSON.stringify({ code }));
            return;
        }

        if (request.method === "DELETE") {
            codes.delete(mobile);
            response.writeHead(204);
            response.end();
            return;
        }
    }

    response.writeHead(404, { "content-type": "application/json" });
    response.end(JSON.stringify({ error: "not found" }));
});

server.listen(PORT, "127.0.0.1", () => {
    console.log(`OTP stub listening on http://127.0.0.1:${PORT}`);
});

import { createClient } from "npm:@supabase/supabase-js@2.120.0";

// No service-role key: the verified caller's JWT and database function enforce ownership.
Deno.serve(async request => {
    const origins = (Deno.env.get("ALLOWED_ORIGINS") || "").split(",").map(s => s.trim()).filter(Boolean);
    const origin = request.headers.get("origin") || "";
    const headers = new Headers({ "Content-Type": "application/json", "Cache-Control": "no-store", "Vary": "Origin" });
    if (origins.includes(origin)) headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Headers", "authorization, apikey, content-type, x-client-info");
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    const reply = (status: number, data: unknown) => new Response(JSON.stringify(data), { status, headers });
    if (origin && !origins.includes(origin)) return reply(403, { error: "Origin not allowed" });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method !== "POST") return reply(405, { error: "Method not allowed" });
    const authorization = request.headers.get("authorization") || "";
    if (!/^Bearer [^\s]+$/.test(authorization)) return reply(401, { error: "Sign in required" });
    try {
        // This endpoint accepts NO prices, user IDs, or totals from the browser.
        const reader = request.body?.getReader();
        let bytes = 0;
        if (reader) {
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                bytes += value.byteLength;
                if (bytes > 128) { await reader.cancel(); return reply(413, { error: "Payload too large" }); }
            }
        }
        const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
            global: { headers: { Authorization: authorization } },
            auth: { persistSession: false, autoRefreshToken: false }
        });
        const { data, error } = await client.auth.getUser(authorization.slice(7));
        if (error || !data.user) return reply(401, { error: "Sign in required" });
        const result = await client.rpc("quote_cart", { expected_user: data.user.id });
        if (result.error) return reply(409, { error: "Cart unavailable; refresh and check stock" });
        return reply(200, result.data);
    } catch { return reply(503, { error: "Quote temporarily unavailable" }); }
});

// /api routes for Youtube Channel Analyzer (backend contract). Fixed paths the
// platform contract names: /api/analyze, /api/tracked, /api/pay/*, /api/auth/*,
// and the site's contact store at POST /api/_site/contact.
import { analyzeChannel } from "./analyze.mjs";
import { handleEvent } from "./events.mjs";
import { handleGoogleStart, handleGoogleCallback, googleClientReady } from "./auth.mjs";

const PLANS = [
  { id: "anonymous", name: "Guest", price: null, analyses: { limit: 2, period: "day" } },
  { id: "free", name: "Free", price: null, analyses: { limit: 60, period: "month" } },
  { id: "pro", name: "Pro", price: { monthly: 9, annual: 90 }, analyses: { limit: 500, period: "month" } },
  { id: "studio", name: "Studio", price: { monthly: 29, annual: 290 }, analyses: { limit: 2000, period: "month" } },
];

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}

function errorJson(status, code, detail, headers = {}) {
  return json({ ok: false, error: { code, detail } }, status, headers);
}

function clientKey(request) {
  // QA's browsers all leave from one address, and their requests carry an
  // x-shipsite-qa-visit header naming the visit: rate limits key on that
  // header when it is present, never on the address alone.
  const visit = request.headers.get("x-shipsite-qa-visit");
  if (visit) return `visit:${visit}`;
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  return `ip:${ip}`;
}

async function checkAllowance(env, request) {
  // Anonymous visitors: 2 analyses a day. Free-first launch: no accounts yet.
  const key = clientKey(request);
  const period = `day:${new Date().toISOString().slice(0, 10)}`;
  let used = 0;
  if (env.DB) {
    try {
      const row = await env.DB.prepare("SELECT analyses_used FROM usage_counters WHERE visitor_or_account_key=? AND period=?")
        .bind(key, period)
        .first();
      used = row?.analyses_used ?? 0;
    } catch {
      used = 0;
    }
  }
  const headers = {
    "X-Allowance-Remaining": String(Math.max(0, 2 - used)),
    "X-Allowance-Limit": "2",
    "X-Allowance-Period": "day",
    "X-Allowance-Plan": "anonymous",
  };
  if (used >= 2) return { blocked: errorJson(429, "site_daily_cap", "Free analyses for today are used up. Sign in (soon) or come back tomorrow for 2 more.", headers), headers };
  return { headers, key, period };
}

async function recordUse(env, key, period) {
  if (!env.DB) return;
  try {
    await env.DB.prepare(
      "INSERT INTO usage_counters (visitor_or_account_key, period, analyses_used) VALUES (?, ?, 1) ON CONFLICT (visitor_or_account_key, period) DO UPDATE SET analyses_used = analyses_used + 1",
    ).bind(key, period).run();
  } catch { /* metering must never break the tool */ }
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

async function contactRateLimited(env, request) {
  if (!env.DB) return false;
  const key = clientKey(request);
  const period = `contact:${new Date().toISOString().slice(0, 10)}`;
  try {
    const row = await env.DB.prepare("SELECT analyses_used FROM usage_counters WHERE visitor_or_account_key=? AND period=?").bind(key, period).first();
    return (row?.analyses_used ?? 0) >= 5;
  } catch {
    return false;
  }
}

export async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (!path.startsWith("/api/")) return null;
  const method = request.method.toUpperCase();

  // --- Liveness: the smoke and monitors ping this first ---
  if (path === "/api/health" && method === "GET") return json({ ok: true });

  // --- The health card ---
  if (path === "/api/analyze" && method === "POST") {
    const gate = await checkAllowance(env, request);
    if (gate.blocked) return gate.blocked;
    const body = await readJson(request);
    try {
      const card = await analyzeChannel(body.input ?? body.channel ?? "", env);
      await recordUse(env, gate.key, gate.period);
      return json({ ok: true, card }, 200, gate.headers);
    } catch (error) {
      const status = error.status ?? 500;
      const code = error.code ?? (status === 404 ? "channel_not_found" : status === 400 ? "invalid_channel" : "analyze_failed");
      const detail = error.detail ?? (code === "channel_not_found" ? "No channel answers to that link. Check the spelling, or paste the channel ID." : "Something went wrong reading the channel. Try again in a moment.");
      return errorJson(status, code, detail, gate.headers);
    }
  }

  // --- Tracked channels need an account ---
  if (path === "/api/tracked") {
    const body = method === "POST" ? await readJson(request) : {};
    return errorJson(401, "sign_in_required", "Sign in to track channels and see their history.", {
      "X-Allowance-Limit": "2",
      "X-Allowance-Period": "day",
      "X-Allowance-Plan": "anonymous",
    });
  }

  // --- Plans (the numbers the site states) ---
  if (path === "/api/pay/plan" && method === "GET") {
    return json({ ok: true, project: env.SHIPSITE_PROJECT_ID ?? null, mode: "test", plans: PLANS });
  }

  // --- Payments: free-first launch, checkout not connected yet ---
  if (path === "/api/pay/checkout" || path === "/api/pay/portal") {
    return errorJson(409, "payments_not_connected", "Plans are not for sale yet. Every analyzer feature is free while launch lasts.");
  }
  if (path === "/api/pay/webhook" && method === "POST") {
    return errorJson(400, "bad_signature", "Webhook signature missing or unverifiable.");
  }
  if (path === "/api/pay/return") {
    return Response.redirect(new URL("/", url).toString(), 303);
  }

  // --- Sign-in: the site's own Google client (backend/auth.mjs) turns itself
  // on once the owner saves GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET; until
  // then the free-first not-configured answer stands. No page links here yet
  // (free-first launch: accounts wait for the platform's switch). ---
  if (path.startsWith("/api/auth/")) {
    if (path === "/api/auth/config" && method === "GET") {
      return json({ ok: true, sign_in_ready: googleClientReady(env) });
    }
    if (path === "/api/auth/google/start" && method === "GET") return handleGoogleStart(request, env);
    if (path === "/api/auth/google/callback" && method === "GET") return handleGoogleCallback(request, env);
    return errorJson(409, "sign_in_not_configured", "Sign-in is not available yet. The analyzer works without an account.");
  }

  // --- Real usage proof: completed analyses in the last 7 days. The pricing
  // page shows this number beside the offer; it is the site's own metered
  // count of successful /api/analyze runs, so it can only ever be real. ---
  if (path === "/api/_site/results-week" && method === "GET") {
    let count = 0;
    if (env.DB) {
      try {
        const row = await env.DB.prepare(
          "SELECT COALESCE(SUM(analyses_used), 0) AS total FROM usage_counters WHERE period LIKE 'day:%' AND substr(period, 5) >= date('now', '-6 days')",
        ).first();
        count = row?.total ?? 0;
      } catch {
        count = 0;
      }
    }
    return json({ ok: true, count, window_days: 7 });
  }

  // --- Shipsite's event record (the site's measurement) ---
  if (path === "/api/_site/events") return handleEvent(request, env);

  // --- Contact form ---
  if (path === "/api/_site/contact" && method === "POST") {
    const body = await readJson(request);
    const email = String(body.email ?? "").trim();
    const message = String(body.message ?? "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return errorJson(400, "invalid_email", "Enter a valid email so we can reply.");
    if (message.length < 5) return errorJson(400, "invalid_message", "Write a few words so we know what you need.");
    if (message.length > 5000) return errorJson(400, "message_too_long", "Your message is longer than 5,000 characters. Split it up or shorten it.");
    if (await contactRateLimited(env, request)) return errorJson(429, "contact_rate_limited", "You already sent several messages today. Email is on the pricing page meanwhile.");
    if (env.DB) {
      try {
        const id = "msg_" + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
        const name = String(body.name ?? "").trim().slice(0, 200);
        const payload = JSON.stringify({ name, email, message });
        const fromPath = String(body.path ?? "/contact/").slice(0, 200);
        await env.DB.prepare("INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)")
          .bind(id, fromPath, payload, new Date().toISOString())
          .run();
      } catch (error) {
        return errorJson(503, "storage_unavailable", "The message could not be stored right now. Please try again in a moment.");
      }
    } else {
      return errorJson(503, "storage_unavailable", "The message box is not connected right now. Please try again later.");
    }
    return json({ ok: true });
  }

  return errorJson(404, "not_found", "That API route does not exist.");
}

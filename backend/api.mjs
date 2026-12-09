// /api routes for Youtube Channel Analyzer (backend contract). Fixed paths the
// platform contract names: /api/analyze, /api/tracked, /api/pay/*, /api/auth/*,
// and the site's contact store at POST /api/_site/contact.
import { analyzeChannel } from "./analyze.mjs";
import { handleEvent } from "./events.mjs";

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
  return json({ ok: false, error: code, detail }, status, headers);
}

function clientKey(request) {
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
  if (path === "/api/analyze" && method === "GET") {
    return errorJson(405, "method_not_allowed", "POST a channel to /api/analyze. GET is not supported.");
  }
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
  if ((path === "/api/tracked" || path === "/api/tracked-channels") && (method === "GET" || method === "POST")) {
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

  // --- Payment status: keysBound/mode read from the key checkout would charge with ---
  if (path === "/api/pay/status" && method === "GET") {
    const secret = env.PAYMENT_SECRET_KEY ?? env.PAYMENT_API_KEY ?? null;
    const live = typeof secret === "string" && /^(sk|rk)_live_/.test(secret);
    return json({ ok: true, keysBound: Boolean(secret), mode: secret ? (live ? "live" : "test") : null, project: env.SHIPSITE_PROJECT_ID ?? null, products: [] });
  }

  // --- Payments: free-first launch, checkout not connected yet ---
  if (path === "/api/pay/checkout" || path === "/api/pay/portal") {
    return errorJson(409, "payments_not_connected", "Plans are not for sale yet. Every analyzer feature is free while launch lasts.");
  }
  if (path === "/api/pay/webhook" && method === "POST") {
    return errorJson(400, "bad_signature", "Webhook signature missing or unverifiable.");
  }
  if (path === "/api/pay/return") {
    return new Response(null, { status: 303, headers: { Location: new URL("/", url).toString() } });
  }

  // --- Sign-in: not configured (free-first launch) ---
  if (path.startsWith("/api/auth/")) {
    if (path === "/api/auth/config" && method === "GET") {
      return json({ ok: true, sign_in_ready: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) });
    }
    if (path === "/api/auth/google/start" && method === "GET") {
      // Not configured: send the visitor back to the site with a plain notice,
      // never a raw JSON error (backend contract: redirect or not-configured page).
      if (!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)) {
        return new Response(null, { status: 302, headers: { Location: new URL("/?sign_in=google_auth_not_configured", url).toString() } });
      }
      const state = crypto.randomUUID();
      const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      authUrl.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
      authUrl.searchParams.set("redirect_uri", new URL("/api/auth/google/callback", url).toString());
      authUrl.searchParams.set("response_type", "code");
      authUrl.searchParams.set("scope", "openid email profile");
      authUrl.searchParams.set("state", state);
      return new Response(null, { status: 302, headers: { Location: authUrl.toString(), "Set-Cookie": `yca_oauth_state=${state}; HttpOnly; Secure; SameSite=Lax; Max-Age=600; Path=/` } });
    }
    if (path === "/api/auth/google/callback" && method === "GET") {
      return new Response(null, { status: 302, headers: { Location: new URL("/", url).toString() } });
    }
    if (path === "/api/auth/logout" && method === "POST") {
      return json({ ok: true }, 200, { "Set-Cookie": "yca_session=; HttpOnly; Secure; SameSite=Lax; Max-Age=0; Path=/" });
    }
    return errorJson(409, "sign_in_not_configured", "Sign-in is not available yet. The analyzer works without an account.");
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
        await env.DB.prepare("INSERT INTO shipsite_contact_messages (email, message, user_agent, created_at) VALUES (?, ?, ?, ?)")
          .bind(email, message, request.headers.get("User-Agent") ?? null, new Date().toISOString())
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

// Google sign-in, direct with the site's own client (GOOGLE_CLIENT_ID /
// GOOGLE_CLIENT_SECRET) whenever the owner has saved both; otherwise the
// free-first not-configured answer the API already gave. Accounts and sessions
// live in the site's D1 (binding DB): accounts row per Google subject, one row
// in sessions per signed-in visitor, a HttpOnly cookie holding the session id.
//
// Flow (Authorization Code, Google's OpenID Connect):
//   GET /api/auth/google/start
//     -> 302 accounts.google.com/o/oauth2/v2/auth with scope "openid email
//        profile", a random state and a random nonce. state + nonce + the
//        page to return to ride back in short-lived HttpOnly cookies, so the
//        D1 never stores pre-login browser state.
//   GET /api/auth/google/callback
//     -> checks state against the cookie, exchanges the code at Google's
//        token endpoint, verifies the id_token (RS256 signature against
//        Google's published JWKS, then iss/aud/exp/nonce), upserts the
//        account, opens a 30-day session, and 302s back to the return path.

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const SESSION_COOKIE = "session";
const STATE_COOKIE = "ga_state";
const SESSION_DAYS = 30;
const STATE_COOKIE_SECONDS = 600;

const encoder = new TextEncoder();

function randomToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

function base64UrlDecode(part) {
  const padded = part.replace(/-/g, "+").replace(/_/g, "/");
  return atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
}

function cookieValue(cookies, name) {
  const header = cookies.find((c) => c.startsWith(`${name}=`));
  if (!header) return null;
  return header.slice(name.length + 1).split(";")[0] || null;
}

function parseCookies(request) {
  const header = request.headers.get("Cookie");
  return header ? header.split(";").map((c) => c.trim()).filter(Boolean) : [];
}

// Only same-origin relative paths come back from a sign-in: never an absolute
// or protocol-relative URL (open redirect).
function safeReturnTo(value) {
  const raw = String(value ?? "/");
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw.slice(0, 200);
}

function clearStateCookies() {
  return [
    `${STATE_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`,
  ];
}

class AuthError extends Error {
  constructor(detail) { super(detail); this.detail = detail; }
}

let jwksCache = { keys: null, fetchedAt: 0 };
async function googleJwks() {
  const fresh = jwksCache.keys && Date.now() - jwksCache.fetchedAt < 60 * 60 * 1000;
  if (!fresh) {
    const res = await fetch(GOOGLE_JWKS_URL);
    if (!res.ok) throw new AuthError(`Google's signing keys could not be read (HTTP ${res.status}).`);
    const jwks = await res.json();
    if (!Array.isArray(jwks.keys) || jwks.keys.length === 0) throw new AuthError("Google's signing keys answer was malformed.");
    jwksCache = { keys: jwks.keys, fetchedAt: Date.now() };
  }
  return jwksCache.keys;
}

export async function verifyIdToken(idToken, clientId, expectedNonce) {
  const parts = String(idToken ?? "").split(".");
  if (parts.length !== 3) throw new AuthError("The id_token is not a signed JWT.");
  let header, claims;
  try {
    header = JSON.parse(base64UrlDecode(parts[0]));
    claims = JSON.parse(base64UrlDecode(parts[1]));
  } catch {
    throw new AuthError("The id_token could not be decoded.");
  }
  if (header.alg !== "RS256") throw new AuthError(`The id_token is signed with ${header.alg}, not RS256.`);
  const keys = await googleJwks();
  const jwk = keys.find((k) => k.kid === header.kid) ?? keys[0];
  if (!jwk) throw new AuthError("No Google signing key matches the id_token.");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const signature = Uint8Array.from(base64UrlDecode(parts[2]), (c) => c.charCodeAt(0));
  const signed = encoder.encode(`${parts[0]}.${parts[1]}`);
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signature, signed);
  if (!valid) throw new AuthError("The id_token's signature does not verify.");
  const now = Math.floor(Date.now() / 1000);
  if (claims.iss !== "https://accounts.google.com" && claims.iss !== "accounts.google.com") throw new AuthError(`The id_token's issuer (${claims.iss}) is not Google.`);
  if (claims.aud !== clientId) throw new AuthError("The id_token's audience is not this site's client.");
  if (!Number.isFinite(claims.exp) || claims.exp <= now) throw new AuthError("The id_token has expired.");
  if (!claims.sub) throw new AuthError("The id_token carries no subject.");
  if (claims.nonce !== expectedNonce) throw new AuthError("The id_token's nonce does not match the sign-in that started it.");
  return claims;
}

export function googleClientReady(env) {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

// A sign-in or checkout opened by a browser click must always land on a page,
// never on raw JSON (owner report orq_rq7ojpg1nt, preview Pro subscribe).
function browserRequested(request) {
  return (request.headers.get("Accept") ?? "").includes("text/html");
}

// GET /api/auth/google/start
export async function handleGoogleStart(request, env) {
  if (!googleClientReady(env)) {
    return browserRequested(request)
      ? backTo(new URL(request.url).origin, "/pricing/?auth=error", [])
      : errorJson409();
  }
  const url = new URL(request.url);
  const returnTo = safeReturnTo(url.searchParams.get("returnTo"));
  const state = randomToken();
  const nonce = randomToken();
  const authorize = new URL(GOOGLE_AUTH_URL);
  authorize.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  authorize.searchParams.set("redirect_uri", `${url.origin}/api/auth/google/callback`);
  authorize.searchParams.set("response_type", "code");
  authorize.searchParams.set("scope", "openid email profile");
  authorize.searchParams.set("state", state);
  authorize.searchParams.set("nonce", nonce);
  const headers = new Headers({ Location: authorize.toString(), "Cache-Control": "no-store" });
  headers.append("Set-Cookie", `${STATE_COOKIE}=${state}.${nonce}.${encodeURIComponent(returnTo)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${STATE_COOKIE_SECONDS}`);
  return new Response(null, { status: 302, headers });
}

// GET /api/auth/google/callback
export async function handleGoogleCallback(request, env) {
  const url = new URL(request.url);
  if (url.searchParams.get("error")) {
    return backTo(url.origin, safeReturnTo(decodeURIComponent(cookieValue(parseCookies(request), STATE_COOKIE)?.split(".")[2] ?? "")), clearStateCookies());
  }
  if (!googleClientReady(env)) return errorJson409();
  const cookies = parseCookies(request);
  const stateCookie = cookieValue(cookies, STATE_COOKIE);
  if (!stateCookie) return backTo(url.origin, "/", clearStateCookies());
  const dot1 = stateCookie.indexOf(".");
  const dot2 = stateCookie.indexOf(".", dot1 + 1);
  if (dot1 < 0 || dot2 < 0) return backTo(url.origin, "/", clearStateCookies());
  const cookieState = stateCookie.slice(0, dot1);
  const nonce = stateCookie.slice(dot1 + 1, dot2);
  const returnTo = safeReturnTo(decodeURIComponent(stateCookie.slice(dot2 + 1) || ""));
  if (!url.searchParams.get("code") || url.searchParams.get("state") !== cookieState) {
    return backTo(url.origin, returnTo, clearStateCookies());
  }

  let token;
  try {
    const res = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: url.searchParams.get("code"),
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: `${url.origin}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });
    const body = await res.json();
    if (!res.ok || !body.id_token) throw new AuthError(body.error_description ?? body.error ?? `token endpoint answered ${res.status}`);
    token = body;
  } catch (error) {
    return browserRequested(request)
      ? backTo(url.origin, "/pricing/?auth=error", clearStateCookies())
      : errorJson(502, "google_token_exchange_failed", `Google did not answer the code exchange: ${error.detail ?? error.message ?? error}`);
  }

  let claims;
  try {
    claims = await verifyIdToken(token.id_token, env.GOOGLE_CLIENT_ID, nonce);
  } catch (error) {
    return browserRequested(request)
      ? backTo(url.origin, "/pricing/?auth=error", clearStateCookies())
      : errorJson(502, "google_id_token_invalid", `The id_token could not be trusted: ${error.detail ?? error.message}`);
  }

  if (!env.DB) return errorJson(503, "storage_unavailable", "Sign-in storage is not connected right now. The analyzer still works without an account.");
  try {
    const now = new Date().toISOString();
    let accountId;
    const existing = await env.DB.prepare("SELECT id FROM accounts WHERE provider='google' AND provider_account_id=?").bind(claims.sub).first();
    if (existing?.id) {
      accountId = existing.id;
      await env.DB.prepare("UPDATE accounts SET email=?, name=?, picture=?, last_seen_at=? WHERE id=?")
        .bind(claims.email ?? null, claims.name ?? null, claims.picture ?? null, now, accountId).run();
    } else {
      accountId = "acc_" + randomToken();
      await env.DB.prepare("INSERT INTO accounts (id, provider, provider_account_id, email, name, picture, created_at, last_seen_at) VALUES (?, 'google', ?, ?, ?, ?, ?, ?)")
        .bind(accountId, claims.sub, claims.email ?? null, claims.name ?? null, claims.picture ?? null, now, now).run();
    }
    const sessionId = "ses_" + randomToken();
    const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString();
    await env.DB.prepare("INSERT INTO sessions (id, account_id, created_at, expires_at) VALUES (?, ?, ?, ?)").bind(sessionId, accountId, now, expires).run();
    const headers = new Headers({
      Location: new URL(returnTo, url.origin).toString(),
      "Cache-Control": "no-store",
      "Set-Cookie": `${SESSION_COOKIE}=${sessionId}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${SESSION_DAYS * 24 * 60 * 60}`,
    });
    headers.append("Set-Cookie", clearStateCookies()[0]);
    return new Response(null, { status: 302, headers });
  } catch (error) {
    return errorJson(503, "storage_unavailable", "The account could not be stored right now. The analyzer still works without an account.");
  }
}

function backTo(origin, returnTo, cookieHeaders) {
  const headers = new Headers({ Location: new URL(returnTo, origin).toString(), "Cache-Control": "no-store" });
  for (const c of cookieHeaders) headers.append("Set-Cookie", c);
  return new Response(null, { status: 302, headers });
}

function errorJson(status, code, detail) {
  return new Response(JSON.stringify({ ok: false, error: { code, detail } }), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function errorJson409() {
  return errorJson(409, "sign_in_not_configured", "Sign-in is not available yet. The analyzer works without an account.");
}

// The account behind the visitor's session cookie, or null. Payments and
// metering read this; the sessions table carries the expiry.
export async function currentAccount(request, env) {
  if (!env?.DB) return null;
  const sessionId = cookieValue(parseCookies(request), SESSION_COOKIE);
  if (!sessionId) return null;
  try {
    return (await env.DB.prepare(
      "SELECT a.id, a.email, a.name, a.picture FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.id = ? AND s.expires_at > ?"
    ).bind(sessionId, new Date().toISOString()).first()) ?? null;
  } catch {
    return null;
  }
}

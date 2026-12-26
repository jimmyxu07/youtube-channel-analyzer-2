// Shipsite's event record: POST /api/_site/events writes one row per reported
// event into shipsite_events (D1 binding DB). The page reports an event at the
// moment it happens (never on page load); the Worker owns the id, the clock
// and the 90-day purge. The Worker-owned payment names (purchase, refund,
// checkout_started, checkout_completed) are refused with 400 — only this
// Worker writes those rows, with "evs_" ids, never "evt_".

const NAME_RE = /^[a-z][a-z0-9_]{1,39}$/;
const KEY_RE = /^[a-z_][a-z0-9_]{0,39}$/i;
const SID_RE = /^[0-9a-f]{1,64}$/;
// The Worker-owned names (purchase, refund, checkout_started,
// checkout_completed and the measurement name trial_task) are refused with
// 400 — only this Worker writes those rows, with "evs_" ids, never "evt_".
const WORKER_OWNED = new Set(["purchase", "refund", "checkout_started", "checkout_completed", "trial_task"]);

// Per-visitor rate limit, in memory (per isolate): 120 events a minute is far
// above any real visit and stops a runaway loop. QA's visit rides
// x-shipsite-qa-visit; everyone else counts by their connecting IP.
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 120;
const hits = new Map();

function visitorKey(request) {
  const qaVisit = request.headers.get("x-shipsite-qa-visit");
  if (qaVisit) return `visit:${qaVisit.slice(0, 64)}`;
  return `ip:${request.headers.get("CF-Connecting-IP") ?? "unknown"}`;
}

function rateLimited(key, now) {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) {
    const cutoff = now - WINDOW_MS;
    for (const [k, times] of hits) {
      if (!times.some((t) => t > cutoff)) hits.delete(k);
    }
  }
  return false;
}

// Props are short scalar values only; anything else is dropped, never stored.
function cleanProps(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out = {};
  for (const [key, value] of Object.entries(raw)) {
    if (Object.keys(out).length >= 12 || !KEY_RE.test(key)) continue;
    if (typeof value === "number" && Number.isFinite(value)) out[key] = value;
    else if (typeof value === "boolean") out[key] = value;
    else if (typeof value === "string" && value) out[key] = value.slice(0, 200);
  }
  return out;
}

function evtId() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return "evt_" + [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}

function errorJson(status, code, detail, headers = {}) {
  return json({ ok: false, error: { code, detail } }, status, headers);
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

export async function handleEvent(request, env) {
  if (request.method.toUpperCase() !== "POST") {
    return errorJson(405, "method_not_allowed", "POST the event to this route.", { Allow: "POST" });
  }
  if (!env || !env.DB) {
    return errorJson(503, "storage_unavailable", "The event store is not connected right now.");
  }
  const body = await readJson(request);
  const name = typeof body.name === "string" ? body.name : "";
  if (!NAME_RE.test(name)) {
    return errorJson(400, "bad_name", "Event names are 2-40 lowercase letters, digits and underscores.");
  }
  if (WORKER_OWNED.has(name)) {
    return errorJson(400, "worker_owned_name", "That event is written by the site's Worker, not reported by the page.");
  }
  const key = visitorKey(request);
  const now = Date.now();
  if (rateLimited(key, now)) {
    return errorJson(429, "rate_limited", "Too many events in a minute from this visit.");
  }
  const path = typeof body.path === "string" && body.path.startsWith("/") ? body.path.slice(0, 256) : "/";
  const props = cleanProps(body.props);
  const sid = typeof body.sid === "string" && SID_RE.test(body.sid) ? body.sid : "";
  const occurredAt = new Date().toISOString();
  try {
    await env.DB.prepare("INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(evtId(), name, path, JSON.stringify(props), occurredAt, sid)
      .run();
  } catch {
    return errorJson(503, "storage_unavailable", "The event could not be stored right now.");
  }
  // Rows older than 90 days leave the record; a small share of writes sweeps.
  if (Math.random() < 0.02) {
    try {
      const cutoff = new Date(now - 90 * 24 * 60 * 60 * 1000).toISOString();
      await env.DB.prepare("DELETE FROM shipsite_events WHERE occurred_at < ?").bind(cutoff).run();
    } catch {
      /* the sweep tries again on a later write */
    }
  }
  return json({ ok: true });
}

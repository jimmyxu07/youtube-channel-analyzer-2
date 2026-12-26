// Server-only settlement of trial_task rows (measurement contract). Every
// logical data job the site's API runs — one /api/analyze or /api/estimate
// call, including its retries and its fallback — settles exactly one row here,
// in the existing shipsite_events table (D1 binding DB). Browsers can never
// produce this event name: POST /api/_site/events refuses it (WORKER_OWNED in
// backend/events.mjs), and this module is imported only by backend/api.mjs.
//
// Measurement rows use the Worker-owned "evs_" id space, derived, never
// random: "evs_" + the first 16 lowercase hex characters of SHA-256 over the
// UTF-8 JSON array ["trial_task", project id, stable job id], written with
// INSERT OR IGNORE so a replayed settlement of the same logical job writes
// nothing a second time.

import { TIERS } from "./plans.mjs";

// The USD price of one YouTube Data API quota unit, in millionths, that turns
// a job's real api_units into cost_micros. The quota cost per method is
// verified (developers.google.com/youtube/data/determine_quota_cost: read
// operations and search.list each cost 1 unit); the published USD price for
// additional quota could not be confirmed against a Google page, so this
// stays null and rows carry their real api_units with cost_micros null —
// unknowns are null, never an invented price. Fill it in only from the
// published price, never from a page claim or an assumption.
const USD_MICROS_PER_QUOTA_UNIT = null;

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Probes, QA runs, acceptance samples and the owner's own tests never settle
// measurement rows: their requests carry the visit header the backend already
// keeps out of metering.
function measurementExcluded(request) {
  return Boolean(request?.headers?.get?.("x-shipsite-qa-visit"));
}

function likeEscaped(value) {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

// One logical job: this caller, this route, this input, inside the
// entitlement period the call was metered in. A retry or replay of the same
// job hashes to the same stable id.
export async function trialTaskJobId(projectId, { route, entitlementKey, input, period }) {
  return sha256Hex(JSON.stringify([route, entitlementKey, input, period]));
}

// job: { request, route, gate, input, outcome, apiUnits, blocked }
// gate is checkAllowance's result for the call being settled: access is
// recorded from the entitlement actually reserved, never inferred from a
// lane, a page claim, a price or the current plan.
export async function settleTrialTask(env, job) {
  const projectId = env?.SHIPSITE_PROJECT_ID;
  const db = env?.DB;
  // No project id or no database: measurement is skipped, never guessed.
  if (!projectId || !db || measurementExcluded(job.request)) return;
  try {
    const gate = job.gate ?? {};
    const signedIn = Boolean(gate.account) && typeof gate.account?.id === "string";
    // Paid means the call reserved a current paid tier row (packs do not
    // exist on this site); everyone else, including anonymous callers, is
    // on the free entitlement.
    const paid = signedIn && Boolean(gate.tier) && gate.tier.id !== "free";
    const access = paid ? "paid" : "free";
    const freeSignedIn = signedIn && !paid && gate.tier?.id === "free";
    // The free tier's own per-30-day allowance; null for paid accounts and
    // for anonymous callers, whose limit is per day, not per 30 days.
    const allowance = freeSignedIn ? TIERS.free.analysesPerMonth : null;
    const outcome = job.outcome === "ok" ? "ok" : "error";
    const apiUnits = Math.max(0, Math.floor(Number(job.apiUnits) || 0));
    const costMicros = USD_MICROS_PER_QUOTA_UNIT == null ? null : apiUnits * USD_MICROS_PER_QUOTA_UNIT;

    // hit: 1 once per account reaching its free 30-day allowance, else 0 —
    // set on the first settlement that shows the account at or past the
    // limit (a blocked call, or the call that spends the last one).
    let hit = 0;
    const accountId = gate.account?.id ?? null;
    if (freeSignedIn) {
      const limit = Number(gate.limit) || allowance;
      const used = Number(gate.used) || 0;
      if (job.blocked || used + 1 >= limit) {
        // account ids are stored as-is ("acc_…", auth.mjs), so match the raw id.
        const pattern = `%"account":"${likeEscaped(accountId)}"%`;
        const already = await db
          .prepare(
            "SELECT id FROM shipsite_events WHERE name = 'trial_task' AND props LIKE ? ESCAPE '\\' AND props LIKE '%\"hit\":1%' LIMIT 1",
          )
          .bind(pattern)
          .first();
        hit = already ? 0 : 1;
      }
    }

    const stableJobId = await trialTaskJobId(projectId, {
      route: job.route,
      entitlementKey: String(gate.key ?? "anonymous"),
      input: String(job.input ?? ""),
      period: String(gate.period ?? ""),
    });
    const id = `evs_${(await sha256Hex(JSON.stringify(["trial_task", projectId, stableJobId]))).slice(0, 16)}`;
    const props = JSON.stringify({
      route: job.route,
      job: stableJobId,
      account: accountId,
      access,
      outcome,
      api_units: apiUnits,
      cost_micros: costMicros,
      allowance,
      hit,
      // Measurement under this policy starts with the release that introduced
      // it; covered_from gets a date only once an unbroken complete
      // measurement window under this policy exists.
      covered_from: null,
    });
    await db
      .prepare("INSERT OR IGNORE INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(id, "trial_task", job.route, props, new Date().toISOString(), null)
      .run();
  } catch {
    // Measurement must never break, delay or change the tool's answer.
  }
}

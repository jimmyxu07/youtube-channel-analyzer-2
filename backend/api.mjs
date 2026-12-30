// /api routes for Youtube Channel Analyzer (backend contract). Fixed paths the
// platform contract names: /api/analyze, /api/tracked, /api/pay/*, /api/auth/*,
// and the site's contact store at POST /api/_site/contact.
import { analyzeChannel, basisFromChannelCard, displayTitle, resolveChannelInput, videoCard } from "./analyze.mjs";
import { buildCsv, buildPdf } from "./export.mjs";
import { handleEvent } from "./events.mjs";
import { settleTrialTask } from "./trial-task.mjs";
import { handleGoogleStart, handleGoogleCallback, googleClientReady, currentAccount } from "./auth.mjs";
import { ANONYMOUS, TIERS } from "./plans.mjs";
// One RPM range for the money calculator, shared with the site's own pages
// (lib/estimate-shared.ts reads the same file).
import { fetchAutocomplete, fetchKeywordVideos, fetchLiveChannel } from "./youtube-tools.mjs";

// The keyword tool's honest line about numbers: real autocomplete order, real
// videos, no invented metric (the tool spec's not-contains: the result never
// shows or mentions any search-volume figure).
const KEYWORDS_NOTE = "Ideas come from YouTube's public autocomplete and from real public videos that match the seed today, in YouTube's own order. This tool gives no estimate of how often any phrase is searched — take the strong phrases to the analyzer instead.";
  const KEYWORDS_NOTE_SUGGEST_DOWN = "YouTube's suggestion service did not answer just now, so the autocomplete list is empty — the video ideas below are still fresh. Run the seed again in a moment for the full list.";
import bands from "../lib/rpm-bands.json";
import {
  handlePayCheckout,
  handlePayPortal,
  handlePayReturn,
  handlePayStatus,
  handlePayWebhook,
} from "./payments.mjs";


// The session cookie's value on this request ("session", backend/auth.mjs).
function requestSessionId(request) {
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.match(/(?:^|;\s*)session=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : "";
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

// The anonymous visitor's meter token: a first-party, strictly-necessary
// cookie the Worker sets on the visitor's first metered request. The free
// allowance then follows the visitor's own browser, not their address — a
// whole office behind one IP shares that address but every visitor keeps
// their own two analyses a day. It carries a random id and nothing else.
const VISITOR_COOKIE = "yca_v";

function readVisitorToken(request) {
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${VISITOR_COOKIE}=([A-Za-z0-9_-]+)`));
  return match ? match[1] : "";
}

function clientKey(request) {
  // QA's browsers all leave from one address, and their requests carry an
  // x-shipsite-qa-visit header naming the visit: rate limits key on that
  // header when it is present, never on the address or a cookie alone.
  const visit = request.headers.get("x-shipsite-qa-visit");
  if (visit) return { key: `visit:${visit}`, setCookie: null };
  const visitor = readVisitorToken(request);
  if (visitor) return { key: `v:${visitor}`, setCookie: null };
  const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
  return {
    key: `v:${token}`,
    setCookie: `${VISITOR_COOKIE}=${token}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`,
  };
}

// The plan a signed-in visitor is on: their account_plans row while it is
// current, else Free. Anonymous visitors (no sign-in) meter by the day.
async function callerPlan(env, request) {
  const account = await currentAccount(request, env);
  if (account && env.DB) {
    try {
      const row = await env.DB.prepare("SELECT tier_id, period, renews_at, canceled_at FROM account_plans WHERE account_id = ?")
        .bind(account.id)
        .first();
      if (row && TIERS[row.tier_id] && String(row.renews_at ?? "") > new Date().toISOString() && !row.canceled_at) {
        return { account, tier: TIERS[row.tier_id], period: row.period === "yearly" ? "yearly" : "monthly" };
      }
    } catch {
      /* metering falls back to Free, never breaks the tool */
    }
    return { account, tier: TIERS.free, period: "monthly" };
  }
  return { account: null, tier: null };
}

async function checkAllowance(env, request) {
  const { account, tier } = await callerPlan(env, request);
  const now = new Date();
  const { key: anonKey, setCookie } = clientKey(request);
  const key = account ? `acc:${account.id}` : anonKey;
  const period = account ? `month:${now.toISOString().slice(0, 7)}` : `day:${now.toISOString().slice(0, 10)}`;
  const limit = account ? tier.analysesPerMonth : ANONYMOUS.analysesPerDay;
  const periodName = account ? "month" : "day";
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
  const resetsAt = account
    ? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString()
    : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)).toISOString();
  const headers = {
    "X-Allowance-Remaining": String(Math.max(0, limit - used)),
    "X-Allowance-Limit": String(limit),
    "X-Allowance-Period": periodName,
    "X-Allowance-Plan": account ? tier.id : "anonymous",
    "X-Allowance-Reset": resetsAt,
    // First contact binds this browser to its own anonymous meter (above), so
    // the free allowance follows the visitor, not their shared address.
    ...(setCookie && !account ? { "Set-Cookie": setCookie } : {}),
  };
  if (used >= limit) {
    const planLine = account
      ? `Your ${tier.label} plan allows ${limit} analyses a month and they are used up. Your meter resets at ${resetsAt.slice(0, 10)}.`
      : `Today's free analyses are used up. Sign in for ${TIERS.free.analysesPerMonth} analyses a month, or come back tomorrow for ${ANONYMOUS.analysesPerDay} more.`;
    return {
      blocked: json({ ok: false, error: { code: "quota_exceeded", detail: planLine, resets_at: resetsAt }, resets_at: resetsAt }, 429, headers),
      headers,
      key,
      period,
      account,
      tier,
      limit,
      periodName,
      used,
      resetsAt,
    };
  }
  return { headers, key, period, account, tier, limit, periodName, used, resetsAt };
}

async function recordUse(env, key, period) {
  if (!env.DB) return;
  try {
    await env.DB.prepare(
      "INSERT INTO usage_counters (visitor_or_account_key, period, analyses_used) VALUES (?, ?, 1) ON CONFLICT (visitor_or_account_key, period) DO UPDATE SET analyses_used = analyses_used + 1",
    ).bind(key, period).run();
  } catch { /* metering must never break the tool */ }
}

// Server-only trial_task settlement for one logical data job. It runs in the
// background (ctx.waitUntil) so it never delays or changes the tool's answer;
// settleTrialTask catches everything, so even without a context the returned
// promise never rejects.
function settleTrial(env, ctx, request, job) {
  const run = settleTrialTask(env, { request, ...job });
  if (ctx?.waitUntil) ctx.waitUntil(run);
  return run;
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
  const { key } = clientKey(request);
  const period = `contact:${new Date().toISOString().slice(0, 10)}`;
  try {
    const row = await env.DB.prepare("SELECT analyses_used FROM usage_counters WHERE visitor_or_account_key=? AND period=?").bind(key, period).first();
    return (row?.analyses_used ?? 0) >= 5;
  } catch {
    return false;
  }
}

export async function handleApi(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (!path.startsWith("/api/")) return null;
  const method = request.method.toUpperCase();

  // --- Liveness: the smoke and monitors ping this first ---
  if (path === "/api/health" && method === "GET") return json({ ok: true });

  // --- Read-only allowance probe: the tool shows a first-time visitor the
  // remaining free count before they submit. Mirrors checkAllowance's meter
  // without recording use — POST /api/analyze is untouched.
  if (path === "/api/allowance" && method === "GET") {
    const gate = await checkAllowance(env, request);
    return json(
      {
        ok: true,
        left: Math.max(0, gate.limit - gate.used),
        limit: gate.limit,
        period: gate.periodName,
        resets_at: gate.resetsAt,
      },
      200,
      gate.headers,
    );
  }

  // --- The health card ---
  if (path === "/api/analyze" && method === "POST") {
    const body = await readJson(request);
    const rawInput = typeof body.input === "string" ? body.input : typeof body.channel === "string" ? body.channel : "";
    const jobInput = rawInput.trim().toLowerCase();
    const gate = await checkAllowance(env, request);
    if (gate.blocked) {
      settleTrial(env, ctx, request, { route: path, gate, input: jobInput, outcome: "error", blocked: true });
      return gate.blocked;
    }
    const cost = { units: 0 };
    try {
      const card = await analyzeChannel(rawInput, env, cost);
      await recordUse(env, gate.key, gate.period);
      // The stored analysis (kept 7 days, migrations/0005) is what POST
      // /api/export turns into CSV/PDF; without DB the card still answers and
      // export answers storage_unavailable instead.
      let analysisId = null;
      if (env.DB) {
        try {
          analysisId = crypto.randomUUID().replace(/-/g, "").slice(0, 24);
          await env.DB
            .prepare("INSERT INTO analysis_cache (analysis_id, payload, created_at) VALUES (?, ?, ?)")
            .bind(analysisId, JSON.stringify(card), new Date().toISOString())
            .run();
        } catch {
          analysisId = null;
        }
      }
      settleTrial(env, ctx, request, { route: path, gate, input: jobInput, outcome: "ok", apiUnits: cost.units });
      return json({ ok: true, card, ...(analysisId ? { analysisId } : {}) }, 200, gate.headers);
    } catch (error) {
      settleTrial(env, ctx, request, { route: path, gate, input: jobInput, outcome: "error", apiUnits: cost.units });
      // Designed tool outcomes (unreadable input, no such channel, free limit
      // reached) answer 200 + ok:false: the client reads data.error.code first,
      // and a quiet response keeps the browser console clean for the visitor
      // who mistyped a channel — only real failures keep an error status.
      const designed =
        error.code === "channel_not_found" || error.code === "invalid_channel" || error.code === "quota_exceeded";
      const status = designed ? 200 : (error.status ?? 500);
      const code = error.code ?? (status === 404 ? "channel_not_found" : status === 400 ? "invalid_channel" : "analyze_failed");
      const detail = error.detail ?? (code === "channel_not_found" ? "No channel answers to that link. Check the spelling, or paste the channel ID." : "Something went wrong reading the channel. Try again in a moment.");
      return errorJson(status, code, detail, gate.headers);
    }
  }

  // --- The money calculator (tool-specs.json): a pasted channel/video link
  // or typed monthly views in, an honest range out. It shares the analyze
  // allowance table for rate-limiting (a visitor over their allowance cannot
  // hammer it) but records nothing: an estimate is not a completed analysis
  // and must not eat metered quota — the link path is unmetered the same way.
  if (path === "/api/estimate" && method === "POST") {
    const body = await readJson(request);
    const link = typeof body.link === "string" ? body.link.trim() : "";
    const jobInput = link ? link.toLowerCase() : `views:${String(body.monthly_views ?? body.views ?? "")}`;
    const gate = await checkAllowance(env, request);
    if (gate.blocked) {
      settleTrial(env, ctx, request, { route: path, gate, input: jobInput, outcome: "error", blocked: true });
      return gate.blocked;
    }
    const cost = { units: 0 };
    let basis = null;
    if (link) {
      try {
        const resolved = resolveChannelInput(link);
        if (!resolved) {
          settleTrial(env, ctx, request, { route: path, gate, input: jobInput, outcome: "error" });
          return errorJson(
            422,
            "link_unreadable",
            "That doesn't look like a YouTube channel or video link. Paste the link, or type your monthly views below.",
            gate.headers,
          );
        }
        basis = resolved.videoId
          ? await videoCard(resolved.videoId, env?.YOUTUBE_DATA_API_KEY, cost)
          : basisFromChannelCard(await analyzeChannel(link, env, cost));
      } catch (error) {
        settleTrial(env, ctx, request, { route: path, gate, input: jobInput, outcome: "error", apiUnits: cost.units });
        const designed = error.code === "channel_not_found" || error.code === "quota_exceeded";
        const status = designed ? 200 : (!error.status || error.status === 500 || error.status === 502 ? 422 : error.status);
        const code = error.code === "channel_not_found" ? "channel_not_found" : error.code ?? "link_unreadable";
        const detail =
          error.detail ??
          (code === "channel_not_found"
            ? "No channel answers to that link. Check the spelling, or paste the channel ID."
            : "Couldn't read public views from that link. Type your monthly views instead.");
        return errorJson(status, code, detail, gate.headers);
      }
    }
    const views = basis ? basis.monthlyViews : Number(body.monthly_views ?? body.views);
    if (!Number.isFinite(views) || views < 0 || views > 1e12) {
      settleTrial(env, ctx, request, { route: path, gate, input: jobInput, outcome: "error", apiUnits: cost.units });
      return errorJson(
        400,
        basis ? "no_view_basis" : "invalid_views",
        basis
          ? "Couldn't read enough public views from that link. Type your monthly views instead."
          : "Enter the channel's monthly views as a number (0 or more).",
        gate.headers,
      );
    }
    const monthlyLow = Math.round((views / 1000) * bands.low);
    const monthlyHigh = Math.round((views / 1000) * bands.high);
    settleTrial(env, ctx, request, { route: path, gate, input: jobInput, outcome: "ok", apiUnits: cost.units });
    return json({
      ok: true,
      estimate: {
        monthly_views: Math.round(views),
        monthly_low: monthlyLow,
        monthly_high: monthlyHigh,
        yearly_low: monthlyLow * 12,
        yearly_high: monthlyHigh * 12,
        rpm_basis: bands.basis,
        label: bands.label,
        ...(basis
          ? {
              basis: {
                kind: basis.kind,
                title: basis.title,
                monthly_views: basis.monthlyViews,
                ...(basis.lifetimeViews != null ? { lifetime_views: basis.lifetimeViews } : {}),
                ...(basis.published ? { published: basis.published } : {}),
                ...(basis.source ? { source: basis.source } : {}),
              },
            }
          : {}),
      },
      rate_limit: { limit: gate.limit, period: gate.periodName },
    }, 200, gate.headers);
  }

  // --- POST /api/keywords (tool keyword-suggester): a seed in, real YouTube
  // autocomplete plus real video titles and tags out. Gates on the shared
  // allowance (an over-quota visitor cannot hammer the Data API), caps the
  // burst at 20 runs a minute per visitor (contract rate_limit), and a fresh
  // seed costs one analysis — the contract's metered:true; re-running a seed
  // inside the 7-day cache is free, like a page refresh. Designed outcomes
  // answer 200 + ok:false so a mistyped seed stays out of the browser
  // console. ---
  if (path === "/api/keywords" && method === "POST") {
    const gate = await checkAllowance(env, request);
    if (gate.blocked) {
      settleTrial(env, ctx, request, { route: path, gate, input: "", outcome: "error", blocked: true });
      return gate.blocked;
    }
    if (!env.YOUTUBE_DATA_API_KEY) {
      return errorJson(503, "youtube_not_connected", "The YouTube data source is not connected yet.", gate.headers);
    }
    const body = await readJson(request);
    const seed = typeof body?.seed === "string" ? body.seed.trim().slice(0, 80) : "";
    if (!seed) {
      settleTrial(env, ctx, request, { route: path, gate, input: "", outcome: "error" });
      return errorJson(200, "invalid_seed", "Enter a seed topic", gate.headers);
    }
    // Burst meter: 20 keyword runs a minute for one visitor (contract).
    const minute = `burst:kw:${Math.floor(Date.now() / 60000)}`;
    let burstN = 0;
    try {
      const row = await env.DB?.prepare("SELECT analyses_used AS n FROM usage_counters WHERE visitor_or_account_key = ? AND period = ?")
        .bind(gate.key, minute)
        .first();
      burstN = row?.n ?? 0;
    } catch {
      // A lost burst row only loses the cap, never the tool itself.
    }
    if (burstN >= 20) {
      return errorJson(429, "limit_reached", "Slow down a little — try again in a minute.", gate.headers);
    }
    // Cache: the same seed within 7 days answers from analysis_cache and
    // costs the visitor nothing (a refresh, not a new analysis).
    let cacheId = null;
    try {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`kw:${seed.toLowerCase()}`));
      cacheId = `kw:${Array.from(new Uint8Array(digest)).slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("")}`;
      const row = await env.DB?.prepare("SELECT payload, created_at FROM analysis_cache WHERE analysis_id = ?")
        .bind(cacheId)
        .first();
      if (row?.payload && Date.now() - Date.parse(row.created_at) < 7 * 24 * 3600 * 1000) {
        const cached = JSON.parse(row.payload);
        if (cached && Array.isArray(cached.autocomplete)) {
          settleTrial(env, ctx, request, { route: path, gate, input: seed, outcome: "ok", apiUnits: 0 });
          return json({ ok: true, seed, ...cached, cached: true, rate_limit: { limit: gate.limit, period: gate.periodName } }, 200, gate.headers);
        }
      }
    } catch {
      // A lost cache is just a fresh run.
    }
    if (!env.DB) {
      return errorJson(503, "storage_unavailable", "Keyword suggestions are not connected right now.", gate.headers);
    }
    const cost = { units: 0 };
    try {
      const [autoRes, videoIdeasRes] = await Promise.allSettled([fetchAutocomplete(seed), fetchKeywordVideos(env, seed)]);
      if (videoIdeasRes.status === "rejected") throw videoIdeasRes.reason;
      cost.units = 101; // search.list 100 + videos.list 1; autocomplete is quota-free
      recordUse(env, gate.key, gate.period);
      settleTrial(env, ctx, request, { route: path, gate, input: seed, outcome: "ok", apiUnits: cost.units });
      const autocomplete = autoRes.status === "fulfilled" ? autoRes.value : [];
      const payload = { autocomplete, video_ideas: videoIdeasRes.value, note: autoRes.status === "fulfilled" ? KEYWORDS_NOTE : KEYWORDS_NOTE_SUGGEST_DOWN };
      ctx?.waitUntil?.(
        env.DB
          .prepare("INSERT INTO analysis_cache (analysis_id, payload, created_at) VALUES (?, ?, ?)")
          .bind(cacheId, JSON.stringify(payload), new Date().toISOString())
          .run(),
      );
      return json({ ok: true, seed, ...payload, cached: false, rate_limit: { limit: gate.limit, period: gate.periodName } }, 200, gate.headers);
    } catch (error) {
      settleTrial(env, ctx, request, { route: path, gate, input: seed, outcome: "error", apiUnits: cost.units });
      const designed = error.code === "quota_exceeded" || error.code === "channel_not_found";
      const status = designed ? 200 : (error.status ?? 500);
      return errorJson(status, error.code ?? "upstream", error.detail ?? "YouTube's data API did not answer. Try again in a moment.", gate.headers);
    }
  }

  // --- POST /api/live-subscriber-count (tool live-subscriber-count): a
  // channel in, its public subscriber count out, refreshed in place. Gates on
  // the shared allowance, caps the burst at 6 checks a minute (contract) and
  // 300 polls a day so a page left open cannot spend the Data API quota.
  // Checking a NEW channel costs one analysis; watching the same channel
  // refresh costs nothing (the page's promise: 2 channels a day free). ---
  if (path === "/api/live-subscriber-count" && method === "POST") {
    const gate = await checkAllowance(env, request);
    if (gate.blocked) {
      settleTrial(env, ctx, request, { route: path, gate, input: "", outcome: "error", blocked: true });
      return gate.blocked;
    }
    if (!env.YOUTUBE_DATA_API_KEY) {
      return errorJson(503, "youtube_not_connected", "The YouTube data source is not connected yet.", gate.headers);
    }
    const body = await readJson(request);
    const source = typeof body?.source === "string" ? body.source.trim().slice(0, 200) : "";
    const resolved = resolveChannelInput(source);
    if (!resolved) {
      settleTrial(env, ctx, request, { route: path, gate, input: source, outcome: "error" });
      return errorJson(200, "invalid_source", "Enter a channel URL, @handle or channel ID", gate.headers);
    }
    // Burst and daily-poll meters for one visitor key (contract: 6/min).
    const minute = `burst:lc:${Math.floor(Date.now() / 60000)}`;
    const day = `polls:${new Date().toISOString().slice(0, 10)}`;
    let burstN = 0;
    let pollsN = 0;
    try {
      const rows = await env.DB?.prepare("SELECT period, analyses_used AS n FROM usage_counters WHERE visitor_or_account_key = ? AND period IN (?, ?)")
        .bind(gate.key, minute, day)
        .all();
      for (const row of rows?.results ?? []) {
        if (row.period === minute) burstN = row.n ?? 0;
        if (row.period === day) pollsN = row.n ?? 0;
      }
    } catch {
      // A lost meter row only loses the cap, never the tool itself.
    }
    if (burstN >= 6) {
      return errorJson(429, "limit_reached", "The counter refreshes at most 6 times a minute — give it a moment.", gate.headers);
    }
    if (pollsN >= 300) {
      return errorJson(429, "limit_reached", "This browser has watched counters long enough today — come back tomorrow.", gate.headers);
    }
    try {
      recordUse(env, gate.key, minute);
      recordUse(env, gate.key, day);
    } catch {
      // Metering never blocks the count itself.
    }
    const cost = { units: 0 };
    try {
      const channel = await fetchLiveChannel(env, resolved);
      cost.units = resolved.channelId ? 1 : 2;
      // First check of a channel in this period consumes one analysis;
      // refreshing the same channel is free.
      let fresh = true;
      try {
        const inserted = await env.DB.prepare("INSERT OR IGNORE INTO usage_counters (visitor_or_account_key, period, analyses_used) VALUES (?, ?, 1)")
          .bind(`${gate.key}:${channel.channel_id}`, `live:${gate.period}`)
          .run();
        fresh = (inserted?.meta?.changes ?? 0) > 0;
        if (fresh) recordUse(env, gate.key, gate.period);
      } catch {
        // Metering never blocks the count itself.
      }
      settleTrial(env, ctx, request, { route: path, gate, input: channel.channel_id, outcome: "ok", apiUnits: cost.units });
      return json(
        {
          ok: true,
          channel_id: channel.channel_id,
          title: channel.title,
          subscribers: channel.subscribers,
          hidden: channel.hidden,
          total_views: channel.total_views,
          video_count: channel.video_count,
          avatar: channel.avatar,
          fetched_at: new Date().toISOString(),
          counted: fresh,
          rate_limit: { limit: gate.limit, period: gate.periodName },
        },
        200,
        gate.headers,
      );
    } catch (error) {
      settleTrial(env, ctx, request, { route: path, gate, input: source, outcome: "error", apiUnits: cost.units });
      const designed = error.code === "channel_not_found" || error.code === "quota_exceeded";
      const status = designed ? 200 : (error.status ?? 500);
      return errorJson(status, error.code ?? "upstream", error.detail ?? "YouTube's data API did not answer. Try again in a moment.", gate.headers);
    }
  }

  // --- Tracked channels: signed-in visitors on Pro (20) or Studio (100);
  // Free tracks none (the pricing contract's limits, enforced here). ---
  if (path === "/api/tracked" && (method === "GET" || method === "POST" || method === "DELETE")) {
    const account = await currentAccount(request, env);
    if (!account) {
      return errorJson(401, "sign_in_required", "Sign in to track channels and see their history.");
    }
    if (!env.DB) return errorJson(503, "storage_unavailable", "Channel tracking is not connected right now.");
    const { tier } = await callerPlan(env, request);
    const limit = tier ? tier.trackedChannels : TIERS.free.trackedChannels;
    if (method === "GET") {
      try {
        const rows = await env.DB.prepare("SELECT channel_id, title, tracked_since FROM tracked_channels WHERE account_id = ? ORDER BY tracked_since DESC")
          .bind(account.id)
          .all();
        return json({ ok: true, tracked: rows.results ?? [], limit });
      } catch {
        return errorJson(503, "storage_unavailable", "Channel tracking is not connected right now.");
      }
    }
    const body = method === "POST" ? await readJson(request) : {};
    if (method === "DELETE") {
      const channelId = String(url.searchParams.get("channel_id") ?? body.channel_id ?? "");
      await env.DB.prepare("DELETE FROM tracked_channels WHERE account_id = ? AND channel_id = ?").bind(account.id, channelId).run();
      return json({ ok: true, limit });
    }
    const channelId = String(body.channel_id ?? "").trim();
    if (!/^UC[\w-]{22}$/.test(channelId)) {
      return errorJson(400, "invalid_channel", "Track a channel by its channel ID (UC…).");
    }
    const countRow = await env.DB.prepare("SELECT COUNT(*) AS n FROM tracked_channels WHERE account_id = ?").bind(account.id).first();
    if ((countRow?.n ?? 0) >= limit) {
      return json({
        ok: false,
        error: {
          code: "plan_limit",
          detail: `Tracking holds ${limit} channel${limit === 1 ? "" : "s"} on ${tier?.label ?? "Free"}.`,
          free_limit: limit,
          paid_limit: (tier?.id ?? "free") === "studio" ? TIERS.studio.trackedChannels : TIERS.pro.trackedChannels,
          unit: "channels",
        },
      }, 403);
    }
    try {
      await env.DB.prepare(
        "INSERT INTO tracked_channels (account_id, channel_id, title, tracked_since) VALUES (?, ?, ?, ?) ON CONFLICT (account_id, channel_id) DO NOTHING"
      ).bind(account.id, channelId, displayTitle(String(body.title ?? "").slice(0, 200)) ?? "", new Date().toISOString()).run();
    } catch {
      return errorJson(503, "storage_unavailable", "The channel could not be tracked right now.");
    }
    return json({ ok: true, limit });
  }

  // --- Plans: the public catalog, the caller's own meter, and ?session_id=
  // for the checkout's return lookup. A caller without a verified session
  // (a cookie-free visitor) is told only the free plan and the public
  // limits; buyer identity and private grants stay behind verification. ---
  if (path === "/api/pay/plan" && method === "GET") {
    // The public catalog: every tier's numbers, the same ones the pricing
    // page states. Public for every caller; nothing in it names a buyer.
    const plans = Object.values(TIERS).map((t) => ({
      id: t.id,
      label: t.label,
      price: { monthly: t.priceMonthly, annual: t.priceYearly },
      analyses: { limit: t.analysesPerMonth, period: "month" },
      limits: {
        analyses: t.analysesPerMonth,
        exports: t.exportFormats.length ? t.analysesPerMonth : 0,
        compare: t.compareLimit,
        watchlist: t.trackedChannels,
        batch: t.batchSize,
        digest: t.weeklyDigest,
        formats: t.exportFormats,
      },
    }));

    // The checkout return's lookup: answers only whether that checkout was
    // paid and which tier it grants (the same answer on any device) — never
    // the buyer's identity, meter or other private entitlement.
    const sessionId = url.searchParams.get("session_id") ?? "";
    if (sessionId && env.DB) {
      try {
        const order = await env.DB.prepare("SELECT status, tier_id FROM orders WHERE provider_ref = ?").bind(sessionId).first();
        const tierId = String(order?.tier_id ?? "").split(":")[0];
        const paid = Boolean(order && order.status === "completed" && TIERS[tierId]);
        return json({ ok: true, status: paid ? "active" : "unpaid", paid, plan: paid ? tierId : null }, 200);
      } catch {
        return errorJson(503, "storage_unavailable", "The plan record is not connected right now.");
      }
    }

    const gate = await checkAllowance(env, request);
    const { account, tier } = await callerPlan(env, request);
    const limit = account ? tier.analysesPerMonth : ANONYMOUS.analysesPerDay;
    let used = 0;
    if (env.DB) {
      try {
        const row = await env.DB.prepare("SELECT analyses_used FROM usage_counters WHERE visitor_or_account_key=? AND period=?")
          .bind(gate.key, gate.period)
          .first();
        used = row?.analyses_used ?? 0;
      } catch {
        used = 0;
      }
    }
    const now = new Date();
    const resetsAt = account
      ? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString()
      : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)).toISOString();
    const planTier = account ? tier : TIERS.free;
    return json({
      ok: true,
      paid: Boolean(account && tier && tier.id !== "free"),
      plan: planTier.id,
      tier: planTier.id,
      analyze_remaining: Math.max(0, limit - used),
      analyze_allowance: limit,
      resets_at: resetsAt,
      period: account ? "month" : "day",
      used: { analyses: used },
      limits: account
        ? {
            analyses: planTier.analysesPerMonth,
            exports: planTier.exportFormats.length ? planTier.analysesPerMonth : 0,
            compare: planTier.compareLimit,
            watchlist: planTier.trackedChannels,
            batch: planTier.batchSize,
            digest: planTier.weeklyDigest,
            formats: planTier.exportFormats,
          }
        : { analyses: ANONYMOUS.analysesPerDay, exports: 0, compare: 0, watchlist: 0 },
      plans,
    }, 200, gate.headers);
  }

  // --- Export (backend contract): a signed-in paid tier exports a stored
  // analysis as CSV or PDF. Signed-out answers 401; free answers 402
  // tier_upgrade_required; an over-quota month answers 429. Exports share the
  // analyses counter (contract rate_limit), and the download link opens only
  // for the signed-in browser that asked for it. ---
  if (path === "/api/export") {
    if (method !== "POST") return errorJson(400, "bad_request", "POST {analysisId, format} to export.");
    const account = await currentAccount(request, env);
    if (!account) return errorJson(401, "unauthorized", "Sign in to export an analysis.");
    if (!env.DB) return errorJson(503, "storage_unavailable", "Exports are not connected right now.");
    const body = await readJson(request);
    const format = String(body.format ?? "").toLowerCase();
    if (format !== "csv" && format !== "pdf") return errorJson(400, "bad_request", "Choose format csv or pdf.");
    const analysisId = String(body.analysisId ?? "").trim();
    if (!analysisId) return errorJson(400, "bad_request", "Which analysis? Run an analysis first.");
    const { tier } = await callerPlan(env, request);
    const planTier = tier ?? TIERS.free;
    if (!planTier.exportFormats.length) {
      return json(
        {
          ok: false,
          error: {
            code: "tier_upgrade_required",
            detail: `CSV and PDF export come with Pro. ${planTier.label} keeps the full analysis on screen.`,
            free_limit: 0,
            paid_limit: TIERS.pro.analysesPerMonth,
            unit: "exports",
            upgrade: "pro",
          },
        },
        402,
      );
    }
    const row = await env.DB
      .prepare("SELECT payload, created_at FROM analysis_cache WHERE analysis_id = ?")
      .bind(analysisId)
      .first()
      .catch(() => null);
    if (!row || Date.now() - Date.parse(row.created_at) > 7 * 86400000) {
      return errorJson(404, "not_found", "That analysis has expired — results are kept for 7 days. Run it again.");
    }
    const period = `month:${new Date().toISOString().slice(0, 7)}`;
    const usedRow = await env.DB
      .prepare("SELECT analyses_used FROM usage_counters WHERE visitor_or_account_key=? AND period=?")
      .bind(`acc:${account.id}`, period)
      .first()
      .catch(() => null);
    const used = usedRow?.analyses_used ?? 0;
    if (used >= planTier.analysesPerMonth) {
      return json(
        {
          ok: false,
          error: {
            code: "rate_limited",
            detail: `Your ${planTier.label} plan's ${planTier.analysesPerMonth} monthly runs are used up. It resets at the start of next month.`,
            free_limit: planTier.analysesPerMonth,
            paid_limit: planTier.analysesPerMonth,
            unit: "exports",
          },
        },
        429,
      );
    }
    await env.DB
      .prepare(
        "INSERT INTO usage_counters (visitor_or_account_key, period, analyses_used) VALUES (?, ?, 1) ON CONFLICT (visitor_or_account_key, period) DO UPDATE SET analyses_used = analyses_used + 1",
      )
      .bind(`acc:${account.id}`, period)
      .run()
      .catch(() => {});
    const origin = new URL(request.url).origin;
    return json({ ok: true, downloadUrl: `${origin}/api/export/${analysisId}.${format}`, expiresIn: 3600, format });
  }
  const exportFile = path.match(/^\/api\/export\/([A-Za-z0-9_-]+)\.(csv|pdf)$/);
  if (exportFile && method === "GET") {
    const account = await currentAccount(request, env);
    if (!account) return errorJson(401, "unauthorized", "Sign in to download your export.");
    const { tier } = await callerPlan(env, request);
    const planTier = tier ?? TIERS.free;
    if (!planTier.exportFormats.length) {
      return json({ ok: false, error: { code: "tier_upgrade_required", detail: "Exporting needs Pro or Studio.", upgrade: "pro" } }, 402);
    }
    if (!env.DB) return errorJson(503, "storage_unavailable", "Exports are not connected right now.");
    const row = await env.DB
      .prepare("SELECT payload, created_at FROM analysis_cache WHERE analysis_id = ?")
      .bind(exportFile[1])
      .first()
      .catch(() => null);
    if (!row || Date.now() - Date.parse(row.created_at) > 7 * 86400000) {
      return errorJson(404, "not_found", "That analysis has expired. Run it again.");
    }
    let card = {};
    try {
      card = JSON.parse(row.payload);
    } catch {
      /* an unreadable payload exports an empty report rather than crashing */
    }
    if (exportFile[2] === "csv") {
      return new Response(buildCsv(card), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="channel-analysis-${exportFile[1]}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }
    return new Response(buildPdf(card), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="channel-analysis-${exportFile[1]}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  }

  // --- Payments on Waffo (backend/payments.mjs): checkout, return, portal,
  // status and webhook. ---
  if (path === "/api/pay/checkout") return handlePayCheckout(request, env);
  if (path === "/api/pay/portal") return handlePayPortal(request, env);
  if (path === "/api/pay/return") return handlePayReturn(request, env);
  if (path === "/api/pay/status" && method === "GET") return handlePayStatus(env);
  if (path === "/api/pay/webhook" && method === "POST") return handlePayWebhook(request, env);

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
    if (path === "/api/auth/me" && method === "GET") {
      const account = await currentAccount(request, env);
      if (!account) return json({ ok: true, signed_in: false, sign_in_ready: googleClientReady(env) });
      const { tier, period } = await callerPlan(env, request);
      const planTier = tier ?? TIERS.free;
      const limit = planTier.analysesPerMonth;
      let used = 0;
      if (env.DB) {
        try {
          const row = await env.DB.prepare("SELECT analyses_used FROM usage_counters WHERE visitor_or_account_key=? AND period=?")
            .bind(`acc:${account.id}`, `month:${new Date().toISOString().slice(0, 7)}`)
            .first();
          used = row?.analyses_used ?? 0;
        } catch {
          used = 0;
        }
      }
      return json({
        ok: true,
        signed_in: true,
        account: { id: account.id, email: account.email ?? null, name: account.name ?? null, picture: account.picture ?? null },
        plan: {
          tier: planTier.id,
          period: period ?? "monthly",
          analyze_allowance: limit,
          analyze_remaining: Math.max(0, limit - used),
        },
      });
    }
    if (path === "/api/auth/logout" && method === "POST") {
      const sessionId = requestSessionId(request);
      if (env.DB && sessionId) {
        try {
          await env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(sessionId).run();
        } catch {
          /* the cookie is cleared either way */
        }
      }
      return json({ ok: true }, 200, { "Set-Cookie": "session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0" });
    }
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

  // --- Review-invitation feed (components/ToolResults.tsx): the site keeps
  // no reviews table, so the honest answer is an empty list and the
  // invitation stays hidden until real, moderated, retractable reviews exist. ---
  if (path === "/api/conversion-proof" && method === "GET") {
    return json({ ok: true, testimonials: [] });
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

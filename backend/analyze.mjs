// Channel data for the health card, from the YouTube Data API
// (www.googleapis.com) with the owner's key. The key is required: without it
// /api/analyze answers 503 api_key_missing, and when the key's quota is spent
// or Google answers 5xx the error is rethrown — this module never scrapes
// youtube.com pages or feeds (backend contract). Nothing about the analyzed
// channel is stored.

export function resolveChannelInput(raw) {
  const input = String(raw ?? "").trim();
  if (!input) return null;
  const uc = input.match(/(UC[\w-]{22})/);
  if (uc) return { channelId: uc[1] };
  // A single video link (watch?v=, youtu.be, /shorts/, /live/): the money
  // calculator can read that video's public views directly.
  const vid = input.match(/(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/i);
  if (vid) return { videoId: vid[1] };
  const handle = input.match(/@([\w.-]{3,40})/);
  if (handle) return { handle: handle[1] };
  // youtube.com/c/name or /user/name
  const c = input.match(/youtube\.com\/(?:c|user)\/([\w.-]{2,60})/i);
  if (c) return { legacy: c[1] };
  if (/^[\w.-]{3,40}$/.test(input)) return { handle: input.replace(/^@/, "") };
  return null;
}

// Quota cost of every YouTube Data API method this module calls, per Google's
// cost table (developers.google.com/youtube/data/determine_quota_cost): read
// operations cost 1 unit, search.list costs 1 unit, every request at least 1.
const API_UNITS = { search: 1, channels: 1, playlistItems: 1, videos: 1 };

async function api(path, key, cost) {
  // The attempt is charged even when it fails, so a job's cost includes
  // failed calls and retries — measurement never undercounts.
  if (cost) cost.units += API_UNITS[path.split("?")[0]] ?? 1;
  const res = await fetch(`https://www.googleapis.com/youtube/v3/${path}${path.includes("?") ? "&" : "?"}key=${key}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const reason = data.error?.errors?.[0]?.reason ?? "";
    if (res.status === 403 && /quotaExceeded|rateLimitExceeded/.test(reason)) {
      throw Object.assign(new Error("quota_exceeded"), { status: 429, code: "quota_exceeded" });
    }
    if (res.status === 400 || res.status === 404) {
      throw Object.assign(new Error("channel_not_found"), { status: 404, code: "channel_not_found" });
    }
    throw Object.assign(new Error(`upstream_${res.status}`), { status: 502, code: `upstream_${res.status}` });
  }
  return data;
}

// YouTube titles and channel names often carry decorative characters from
// other writing systems (a CJK suffix like "Marques Brownlee シ"). An en page
// must not render text in a script the page does not use, so display titles
// keep only Latin text: strip non-Latin script characters and CJK
// decorations, then collapse the spacing they leave behind.
const NON_LATIN_DISPLAY =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Thai}\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Tamil}\p{Script=Telugu}\p{Script=Kannada}\p{Script=Malayalam}\p{Script=Gujarati}\p{Script=Gurmukhi}\u3000-\u303F\u3200-\u33FF\uF900-\uFAFF\uFE00-\uFE0F\uFEFF\uFF01-\uFF60\uFFE0-\uFFE6\u{1F100}-\u{1F2FF}]/gu;

const NAMED_ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00A0" };
function decodeEntities(s) {
  if (!s.includes("&")) return s;
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]*);/g, (whole, body) => {
    if (body[0] === "#") {
      const code = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, body) ? NAMED_ENTITIES[body] : whole;
  });
}

export function displayTitle(raw, fallback = null) {
  // search.list snippet titles arrive XML-escaped ("&amp;"): decode the few
  // named and numeric entities before cleaning, so a visitor reads "A & B",
  // never the raw escape.
  const cleaned = decodeEntities(String(raw ?? ""))
    .replace(NON_LATIN_DISPLAY, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[\s\-–—|·:.,~*"']+(?=[A-Za-z0-9])/, "")
    .replace(/[|:~]+$/, "")
    .trim();
  return cleaned || fallback;
}

// RPM bands the money calculator states: $2 low, $5 typical, $11 high per
// 1,000 views. Health-card earnings use the same bands.
const RPM = { low: 2, typical: 5, high: 11 };

function buildCard(meta, videos, source) {
  const now = Date.now();
  const dated = videos.filter((v) => v.published).sort((a, b) => new Date(a.published) - new Date(b.published));
  const weeks = dated.length >= 2 ? Math.max(0.5, (new Date(dated[dated.length - 1].published) - new Date(dated[0].published)) / (1000 * 60 * 60 * 24 * 7)) : null;
  const uploadsPerWeek = weeks ? +(dated.length / weeks).toFixed(2) : null;
  const totalRecentViews = videos.reduce((s, v) => s + (v.views || 0), 0);
  const avgViews = videos.length ? Math.round(totalRecentViews / videos.length) : null;
  const outliers = videos.length >= 4
    ? [...videos].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 2)
        .filter((v) => avgViews && v.views >= avgViews * 2.5)
        .map((v) => ({ videoId: v.videoId, title: displayTitle(v.title), views: v.views }))
    : [];
  // Views per month for the last 12 calendar months (from the sample we have).
  const monthMap = new Map();
  for (const v of dated) {
    const key = v.published.slice(0, 7);
    monthMap.set(key, (monthMap.get(key) ?? 0) + (v.views || 0));
  }
  const months = [];
  const anchor = new Date(now);
  anchor.setUTCDate(1);
  for (let i = 11; i >= 0; i--) {
    // Calendar months, not 30.44-day steps: fixed-length steps drift across
    // month boundaries and produce duplicate or skipped month keys.
    const d = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() - i, 1));
    const key = d.toISOString().slice(0, 7);
    months.push({ month: key, views: monthMap.get(key) ?? null });
  }
  const uploadsPerMonth = uploadsPerWeek ? uploadsPerWeek * 4.33 : null;
  const monthlyViews = avgViews && uploadsPerMonth ? Math.round(avgViews * uploadsPerMonth) : null;
  const earnings = monthlyViews
    ? {
        monthlyLow: Math.round((monthlyViews / 1000) * RPM.low),
        monthlyHigh: Math.round((monthlyViews / 1000) * RPM.high),
        yearlyLow: Math.round((monthlyViews / 1000) * RPM.low * 12),
        yearlyHigh: Math.round((monthlyViews / 1000) * RPM.high * 12),
      }
    : null;
  const dataGaps = [];
  if (!meta.subscribers) dataGaps.push("subscriber_count");
  return {
    source,
    fetchedAt: new Date().toISOString(),
    dataGaps,
    title: displayTitle(meta.title),
    channelId: meta.channelId,
    avatar: meta.avatar,
    subscribers: meta.subscribers,
    totalViews: meta.totalViews ?? null,
    subscribersText: meta.subscribersText ?? null,
    uploadsPerWeek,
    recentVideos: videos.length,
    totalRecentViews,
    avgViewsPerVideo: avgViews,
    outliers,
    monthlyViews: months,
    earningsEstimate: earnings,
  };
}

async function similarChannels(title, selfId, key, cost) {
  if (!title) return [];
  try {
    const data = await api(`search?part=snippet&type=channel&maxResults=5&q=${encodeURIComponent(title)}`, key, cost);
    const ids = (data.items ?? [])
      .map((i) => i.snippet?.channelId || i.id?.channelId)
      .filter((id) => id && id !== selfId)
      .slice(0, 4);
    if (!ids.length) return [];
    const names = await api(`channels?part=snippet&id=${ids.join(",")}`, key, cost);
    return (names.items ?? []).map((c) => ({ channelId: c.id, title: displayTitle(c.snippet?.title ?? c.id, c.id) }));
  } catch {
    return [];
  }
}

export async function analyzeChannel(input, env, cost = null) {
  const resolved = resolveChannelInput(input);
  if (!resolved) {
    throw Object.assign(new Error("invalid_channel"), { status: 400, code: "invalid_channel", detail: "Paste a channel URL, @handle or channel ID" });
  }
  const key = env?.YOUTUBE_DATA_API_KEY;
  if (!key) {
    throw Object.assign(new Error("api_key_missing"), {
      status: 503,
      code: "api_key_missing",
      detail: "The analyzer's data key is not connected yet. The health card needs it to read a channel — please try again later.",
    });
  }
  // A pasted video link (watch?v=, youtu.be, /shorts/, /live/) names the
  // channel behind it: read that video's channelId first, then analyze the
  // channel — the same resolution the money calculator's link path uses.
  let channel = resolved;
  if (resolved.videoId) {
    const vData = await api(`videos?part=snippet&id=${resolved.videoId}`, key, cost);
    const video = vData.items?.[0];
    if (!video?.snippet?.channelId) {
      throw Object.assign(new Error("channel_not_found"), { status: 404, code: "channel_not_found" });
    }
    channel = { channelId: video.snippet.channelId };
  }
  const part = channel.channelId ? `id=${channel.channelId}` : channel.handle ? `forHandle=@${channel.handle}` : `forUsername=${channel.legacy}`;
  const data = await api(`channels?part=snippet,statistics,contentDetails&${part}`, key, cost);
  const ch = data.items?.[0];
  if (!ch) throw Object.assign(new Error("channel_not_found"), { status: 404, code: "channel_not_found" });
  const uploadsId = ch.contentDetails?.relatedPlaylists?.uploads;
  let videos = [];
  if (uploadsId) {
    const pData = await api(`playlistItems?part=contentDetails&maxResults=15&playlistId=${uploadsId}`, key, cost);
    const ids = (pData.items ?? []).map((i) => i.contentDetails.videoId).join(",");
    if (ids) {
      const vData = await api(`videos?part=snippet,statistics&id=${ids}`, key, cost);
      videos = (vData.items ?? []).map((v) => ({
        videoId: v.id,
        title: displayTitle(v.snippet?.title ?? ""),
        published: v.snippet?.publishedAt ?? null,
        views: Number(v.statistics?.viewCount ?? 0),
      }));
    }
  }
  const card = buildCard(
    {
      title: displayTitle(ch.snippet?.title ?? null),
      channelId: ch.id,
      avatar: ch.snippet?.thumbnails?.medium?.url ?? null,
      totalViews: Number(ch.statistics?.viewCount ?? 0) || null,
      subscribers: Number(ch.statistics?.subscriberCount ?? 0) || null,
      subscribersText: ch.statistics?.hiddenSubscriberCount ? null : `${Number(ch.statistics?.subscriberCount ?? 0).toLocaleString("en-US")} subscribers`,
    },
    videos,
    "api",
  );
  card.similarChannels = await similarChannels(card.title, card.channelId, key, cost);
  return card;
}

// --- Money-calculator link basis: turn a pasted video link into a public
// views basis the estimator can use. Reads the video from the YouTube Data
// API like everything else (no public-page scraping, backend contract);
// nothing about the video is stored. ---

function linkError(code, detail, status = 422) {
  throw Object.assign(new Error(code), { status, code, detail });
}

export async function videoCard(videoId, key = null, cost = null) {
  if (!key) {
    throw Object.assign(new Error("api_key_missing"), {
      status: 503,
      code: "api_key_missing",
      detail: "The estimator's data key is not connected yet, so it cannot read a link's public views — type your monthly views instead.",
    });
  }
  const data = await api(`videos?part=snippet,statistics&id=${encodeURIComponent(videoId)}`, key, cost);
  const v = data.items?.[0];
  if (!v) {
    linkError("link_unreadable", "Couldn't read public views from that video link. Type your monthly views instead.");
  }
  const lifetimeViews = Number(v.statistics?.viewCount ?? 0) || null;
  if (!lifetimeViews || lifetimeViews <= 0) {
    linkError("link_unreadable", "Couldn't read public views from that video link. Type your monthly views instead.");
  }
  const published = (v.snippet?.publishedAt ?? "").slice(0, 10) || null;
  const title = displayTitle(v.snippet?.title ?? "") || "This video";
  const channel = displayTitle(v.snippet?.channelTitle ?? "") || null;
  const ageDays = published ? Math.max(1, (Date.now() - new Date(published).getTime()) / 86400000) : null;
  const monthlyViews = ageDays ? Math.round((lifetimeViews / ageDays) * 30.44) : null;
  return {
    kind: "video",
    videoId,
    title,
    channel,
    lifetimeViews,
    published,
    monthlyViews,
    source: "api",
  };
}

// A channel link's estimate basis: average views per video times the upload
// pace from the card; when the sample is too thin for that, the recent full
// months of views (the current calendar month is still partial and excluded).
export function basisFromChannelCard(card) {
  const uploadsPerMonth = card.uploadsPerWeek ? card.uploadsPerWeek * 4.33 : null;
  let monthly =
    card.avgViewsPerVideo && uploadsPerMonth ? Math.round(card.avgViewsPerVideo * uploadsPerMonth) : null;
  if (!monthly) {
    const currentMonth = new Date().toISOString().slice(0, 7);
    const recent = (card.monthlyViews ?? []).filter(
      (m) => m.views != null && m.month !== currentMonth,
    ).slice(-3);
    monthly = recent.length
      ? Math.round(recent.reduce((sum, m) => sum + m.views, 0) / recent.length)
      : null;
  }
  if (!monthly || monthly <= 0) {
    linkError(
      "no_view_basis",
      "Couldn't read enough public views from that channel to base an estimate on. Type your monthly views instead.",
    );
  }
  return {
    kind: "channel",
    title: card.title ?? "This channel",
    monthlyViews: monthly,
    source: card.source ?? "api",
  };
}

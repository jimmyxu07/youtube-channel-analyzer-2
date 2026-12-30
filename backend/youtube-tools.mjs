// Public-data fetches for the keyword tool and the live subscriber counter
// (backend contract: POST /api/keywords, POST /api/live-subscriber-count).
// The keyword tool reads two public sources: YouTube's own autocomplete
// suggestions (suggestqueries.google.com — no Data API quota) and the titles
// and tags of real public videos found through search.list + videos.list
// (~101 Data API units a fresh run — 100 flat for search.list). The live
// counter reads one channel's public statistics (channels.list or
// videos.list, 1 unit each). Nothing about the visitor is stored; the
// keyword cache keeps only the public result, keyed by a hash of the seed,
// and the usage counters never see a channel name.

import { displayTitle } from "./analyze.mjs";

const API = "https://www.googleapis.com/youtube/v3";
const SUGGEST = "https://suggestqueries.google.com/complete/search";

function fail(code, status, detail) {
  throw Object.assign(new Error(code), { code, status, detail });
}

async function googleJson(path, key) {
  const url = `${API}/${path}${path.includes("?") ? "&" : "?"}key=${encodeURIComponent(key)}`;
  let res;
  try {
    res = await fetch(url, {
      headers: { "User-Agent": "YoutubeChannelAnalyzer/1.0 (+https://youtubechannelanalyzer.com)" },
    });
  } catch {
    fail("upstream", 502, "YouTube's data API did not answer. Try again in a moment.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const reason = data?.error?.errors?.[0]?.reason ?? "";
    if (res.status === 403 && /quotaExceeded|rateLimitExceeded|dailyLimitExceeded/.test(reason)) {
      fail("quota_exceeded", 429, "YouTube's public-data quota is spent for today — try again tomorrow.");
    }
    if (res.status === 400 || res.status === 404) {
      fail("channel_not_found", 200, "No channel answers to that input. Check the spelling, or paste the channel ID (UC…).");
    }
    fail(`upstream_${res.status}`, 502, "YouTube's data API did not answer. Try again in a moment.");
  }
  return data;
}

// One ask of YouTube's suggestion service; throws upstream_suggest when the
// answer is missing or unreadable (the service hiccups now and then for
// datacenter egress).
async function askAutocomplete(seed) {
  let res;
  try {
    res = await fetch(`${SUGGEST}?client=firefox&ds=yt&hl=en&q=${encodeURIComponent(seed)}`, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; YoutubeChannelAnalyzer/1.0)" },
    });
  } catch {
    fail("upstream_suggest", 502, "YouTube's suggestion service did not answer. Try again in a moment.");
  }
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    fail("upstream_suggest", 502, "YouTube's suggestion service returned an unreadable answer.");
  }
  return data;
}

// YouTube's public autocomplete for the seed, ds=yt (YouTube scope), the
// Firefox JSON client. Answers [query, [suggestions]]; defensive parsing
// because Google has shipped variants. One quiet retry before giving up,
// because a single unreadable answer is usually transient.
export async function fetchAutocomplete(seed) {
  let data;
  try {
    data = await askAutocomplete(seed);
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 450));
    data = await askAutocomplete(seed);
  }
  const list = Array.isArray(data) && Array.isArray(data[1]) ? data[1] : [];
  const lower = seed.toLowerCase();
  const out = [];
  for (const raw of list) {
    if (typeof raw !== "string") continue;
    const item = raw.trim();
    if (!item || item.toLowerCase() === lower) continue;
    if (out.some((seen) => seen.toLowerCase() === item.toLowerCase())) continue;
    out.push(item);
    if (out.length >= 12) break;
  }
  return out;
}

// Real video titles (+ real tags where the videos.list follow-up answers)
// that the seed matches today. search.list costs 100 quota units flat, so the
// caller caches this per seed (7 days) — a cache hit costs nothing.
export async function fetchKeywordVideos(env, seed) {
  const key = env?.YOUTUBE_DATA_API_KEY;
  const search = await googleJson(`search?part=snippet&type=video&maxResults=8&q=${encodeURIComponent(seed)}`, key);
  const items = (Array.isArray(search.items) ? search.items : [])
    .filter((item) => item.id?.kind === "youtube#video" && item.id?.videoId)
    .slice(0, 6);
  const tagMap = {};
  const ids = items.map((item) => item.id.videoId);
  if (ids.length) {
    try {
      const videos = await googleJson(`videos?part=snippet&id=${ids.join(",")}`, key);
      for (const video of videos.items ?? []) {
        if (video.id) tagMap[video.id] = Array.isArray(video.snippet?.tags) ? video.snippet.tags : [];
      }
    } catch {
      // Tags are a bonus on top of the titles; titles alone still answer.
    }
  }
  return items.map((item) => ({
    title: displayTitle(String(item.snippet?.title ?? "")),
    channel: displayTitle(String(item.snippet?.channelTitle ?? "")),
    tags: (tagMap[item.id.videoId] ?? []).slice(0, 6),
  }));
}

// One channel's public statistics for the live counter. Accepts every shape
// resolveChannelInput returns: a channel ID, a video link (its channel), an
// @handle, or a legacy youtube.com/user/… name. Two lookups at most before
// the final channels.list: 1–3 units per check.
export async function fetchLiveChannel(env, resolved) {
  const key = env?.YOUTUBE_DATA_API_KEY;
  const notFound = "No channel answers to that input. Check the spelling, or paste the channel ID (UC…).";
  let channelId = resolved.channelId ?? null;
  if (!channelId && resolved.videoId) {
    const video = await googleJson(`videos?part=snippet&id=${encodeURIComponent(resolved.videoId)}`, key);
    channelId = video.items?.[0]?.snippet?.channelId ?? null;
  }
  if (!channelId) {
    const name = resolved.handle ?? resolved.legacy ?? null;
    if (name) {
      const byHandle = await googleJson(
        `channels?part=snippet,statistics&forHandle=${encodeURIComponent(`@${name}`)}&maxResults=1`,
        key,
      );
      channelId = byHandle.items?.[0]?.id ?? null;
      if (!channelId) {
        // Legacy /user/… names resolve through forUsername.
        const byUser = await googleJson(
          `channels?part=snippet,statistics&forUsername=${encodeURIComponent(name)}&maxResults=1`,
          key,
        );
        channelId = byUser.items?.[0]?.id ?? null;
      }
    }
  }
  if (!channelId) fail("channel_not_found", 200, notFound);
  const channel = await googleJson(`channels?part=snippet,statistics&id=${encodeURIComponent(channelId)}`, key);
  const item = channel.items?.[0];
  if (!item) fail("channel_not_found", 200, notFound);
  const stats = item.statistics ?? {};
  const hidden = Boolean(stats.hiddenSubscriberCount);
  return {
    channel_id: item.id,
    title: displayTitle(String(item.snippet?.title ?? "")),
    subscribers: hidden ? null : Number(stats.subscriberCount ?? 0),
    hidden,
    total_views: stats.viewCount ? Number(stats.viewCount) : null,
    video_count: stats.videoCount ? Number(stats.videoCount) : null,
    avatar: item.snippet?.thumbnails?.default?.url ?? null,
  };
}

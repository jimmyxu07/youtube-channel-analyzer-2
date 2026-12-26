// Channel data for the health card, from the YouTube Data API (www.googleapis.com)
// with the owner's key. While the key is not bound, or when its daily quota is
// spent, the route answers 200 from the channel's public uploads feed with
// data_source "rss_fallback" (backend contract). Nothing about the analyzed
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

export function displayTitle(raw, fallback = null) {
  const cleaned = String(raw ?? "")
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
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now - i * 30.44 * 86400000);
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

// --- RSS fallback (backend contract): while the YouTube Data API key is not
// bound, or when its daily quota is spent, /api/analyze still answers 200,
// built from the channel's public uploads feed with data_source
// "rss_fallback". Subscriber count and total views are not in that feed: they
// stay null and the card's data_gaps say so.

function rssUrl(resolved) {
  if (resolved.channelId) return `https://www.youtube.com/feeds/videos.xml?channel_id=${resolved.channelId}`;
  if (resolved.legacy) return `https://www.youtube.com/feeds/videos.xml?user=${encodeURIComponent(resolved.legacy)}`;
  // No handle branch here: the feed's ?user= param only answers for true
  // legacy usernames; a modern @handle fed to it can return an unrelated
  // channel (verified: @MrBeast resolved to a 2006 channel with 3 videos).
  // rssCard resolves a handle to its channel ID first.
  return null;
}

// Resolve a modern @handle to its channel ID from the public channel page's
// canonical link. Returns null when the page cannot be read.
async function resolveHandleId(handle) {
  try {
    const res = await fetch(`https://www.youtube.com/@${encodeURIComponent(handle)}`, {
      headers: { "User-Agent": VIDEO_UA, "Accept-Language": "en-US,en;q=0.9" },
      redirect: "follow",
    });
    if (!res.ok) return null;
    const html = await res.text();
    return (html.match(/rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/) ?? [])[1] ?? null;
  } catch {
    return null;
  }
}

function parseFeedVideos(xml) {
  return xml
    .split("<entry>")
    .slice(1)
    .map((entry) => ({
      videoId: (entry.match(/<yt:videoId>([^<]+)</) ?? [])[1] ?? null,
      title: ((entry.match(/<title[^>]*>([^<]+)</) ?? [])[1] ?? "").trim(),
      published: (entry.match(/<published>([^<]+)</) ?? [])[1] ?? null,
      views: Number((entry.match(/views="(\d+)"/) ?? [])[1] ?? 0),
    }))
    .filter((v) => v.videoId);
}

async function rssCard(resolved) {
  if (resolved.handle && !resolved.channelId) {
    const channelId = await resolveHandleId(resolved.handle);
    if (!channelId) {
      throw Object.assign(new Error("channel_not_found"), { status: 404, code: "channel_not_found", detail: "No channel answers to that handle. Check the spelling, or paste the channel ID." });
    }
    resolved = { channelId };
  }
  const url = rssUrl(resolved);
  if (!url) {
    throw Object.assign(new Error("channel_not_found"), { status: 404, code: "channel_not_found", detail: "This channel cannot be read without the YouTube Data API key." });
  }
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; YoutubeChannelAnalyzer/1.0)" } });
  if (!res.ok) {
    throw Object.assign(new Error("channel_not_found"), { status: 404, code: "channel_not_found", detail: "No public uploads feed answered for this channel." });
  }
  const xml = await res.text();
  const channelId = (xml.match(/<yt:channelId>([^<]+)<\/yt:channelId>/) ?? [])[1] ?? resolved.channelId ?? null;
  const title = ((xml.match(/<title[^>]*>([^<]+)<\/title>/) ?? [])[1] ?? "").replace(/^Uploads from /, "").trim() || null;
  const videos = parseFeedVideos(xml);
  if (!videos.length && !channelId) {
    throw Object.assign(new Error("channel_not_found"), { status: 404, code: "channel_not_found", detail: "The uploads feed did not name a channel." });
  }
  const card = buildCard(
    { title, channelId, avatar: null, subscribers: null, subscribersText: null },
    videos,
    "rss_fallback",
  );
  card.data_source = "rss_fallback";
  card.dataGaps = ["subscriber_count", "total_views"];
  card.similarChannels = [];
  return card;
}

export async function analyzeChannel(input, env, cost = null) {
  const resolved = resolveChannelInput(input);
  if (!resolved) {
    throw Object.assign(new Error("invalid_channel"), { status: 400, code: "invalid_channel", detail: "Paste a channel URL, @handle or channel ID" });
  }
  const key = env?.YOUTUBE_DATA_API_KEY;
  if (!key) return await rssCard(resolved);
  try {
    const part = resolved.channelId ? `id=${resolved.channelId}` : resolved.handle ? `forHandle=@${resolved.handle}` : `forUsername=${resolved.legacy}`;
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
        subscribers: Number(ch.statistics?.subscriberCount ?? 0) || null,
        subscribersText: ch.statistics?.hiddenSubscriberCount ? null : `${Number(ch.statistics?.subscriberCount ?? 0).toLocaleString("en-US")} subscribers`,
      },
      videos,
      "api",
    );
    card.similarChannels = await similarChannels(card.title, card.channelId, key, cost);
    return card;
  } catch (error) {
    if (error && (error.code === "quota_exceeded" || error.code === "upstream_500" || error.code === "upstream_503")) {
      return await rssCard(resolved);
    }
    throw error;
  }
}

// --- Money-calculator link basis: turn a pasted video link into a public
// views basis the estimator can use. Reads the public watch page only; nothing
// about the video is stored. ---

const VIDEO_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

function linkError(code, detail, status = 422) {
  throw Object.assign(new Error(code), { status, code, detail });
}

function decodeHtmlEntities(s) {
  return s
    .replace(/\\u0026/g, "&")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

export async function videoCard(videoId) {
  // oEmbed answers without a bot wall and names the video and its channel.
  let oembed = null;
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D${encodeURIComponent(videoId)}&format=json`,
      { headers: { "User-Agent": "Mozilla/5.0 (compatible; YoutubeChannelAnalyzer/1.0)" } },
    );
    if (res.ok) oembed = await res.json();
  } catch {
    // fall through to the public pages
  }
  let html = "";
  try {
    const res = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&hl=en`, {
      headers: { "User-Agent": VIDEO_UA, "Accept-Language": "en-US,en;q=0.9" },
      redirect: "follow",
    });
    if (res.ok) html = await res.text();
  } catch {
    // fall through: nothing readable from the public page
  }
  const viewsMatch =
    html.match(/itemprop="interactionCount" content="(\d+)"/) ?? html.match(/"viewCount":"(\d+)"/);
  let lifetimeViews = viewsMatch ? Number(viewsMatch[1]) : null;
  let published =
    (html.match(/itemprop="datePublished" content="([\d-]{10})/) ??
      html.match(/"publishDate":"([\d-]{10})/) ??
      [])[1] ?? null;
  let channel = displayTitle(
    decodeHtmlEntities(
      (html.match(/"ownerChannelName":"((?:[^"\\]|\\.)*)"/) ?? html.match(/"author":"((?:[^"\\]|\\.)*)"/) ?? [])[1] ?? "",
    ).trim() || oembed?.author_name || null,
  );
  // No exact views from the watch page (it is often bot-walled): the channel's
  // public uploads feed still carries this video's views and date when it is
  // among the recent uploads.
  if (!lifetimeViews || !published) {
    const authorUrl = typeof oembed?.author_url === "string" ? oembed.author_url : null;
    const handleFromUrl = authorUrl ? (authorUrl.match(/\/@([\w.-]+)/) ?? [])[1] ?? null : null;
    const channelId =
      (authorUrl?.match(/channel\/(UC[\w-]{22})/) ?? [])[1] ??
      (handleFromUrl ? await resolveHandleId(handleFromUrl) : null);
    if (channelId) {
      try {
        const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`, {
          headers: { "User-Agent": "Mozilla/5.0 (compatible; YoutubeChannelAnalyzer/1.0)" },
        });
        if (res.ok) {
          const entry = parseFeedVideos(await res.text()).find((v) => v.videoId === videoId);
          if (entry) {
            lifetimeViews = lifetimeViews || (entry.views > 0 ? entry.views : null);
            published = published || entry.published;
          }
        }
      } catch {
        // fall through
      }
    }
  }
  if (!lifetimeViews || lifetimeViews <= 0) {
    linkError("link_unreadable", "Couldn't read public views from that video link. Type your monthly views instead.");
  }
  const title =
    displayTitle(
      decodeHtmlEntities(
        ((html.match(/<meta name="title" content="([^"]*)"/) ?? [])[1] || "") || oembed?.title || "",
      ).trim(),
    ) || "This video";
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
    source: card.data_source === "rss_fallback" ? "rss_fallback" : card.source ?? "api",
  };
}

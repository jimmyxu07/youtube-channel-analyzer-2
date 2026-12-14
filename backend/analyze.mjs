// Channel data for the health card, from the YouTube Data API (www.googleapis.com)
// with the owner's key. While the key is not bound the route answers 503
// api_key_missing and the page shows its not-connected state. Nothing about the
// analyzed channel is stored.

export function resolveChannelInput(raw) {
  const input = String(raw ?? "").trim();
  if (!input) return null;
  const uc = input.match(/(UC[\w-]{22})/);
  if (uc) return { channelId: uc[1] };
  const handle = input.match(/@([\w.-]{3,40})/);
  if (handle) return { handle: handle[1] };
  // youtube.com/c/name or /user/name
  const c = input.match(/youtube\.com\/(?:c|user)\/([\w.-]{2,60})/i);
  if (c) return { legacy: c[1] };
  if (/^[\w.-]{3,40}$/.test(input)) return { handle: input.replace(/^@/, "") };
  return null;
}

async function api(path, key) {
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
        .map((v) => ({ videoId: v.videoId, title: v.title, views: v.views }))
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
    title: meta.title,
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

async function similarChannels(title, selfId, key) {
  if (!title) return [];
  try {
    const data = await api(`search?part=snippet&type=channel&maxResults=5&q=${encodeURIComponent(title)}`, key);
    const ids = (data.items ?? [])
      .map((i) => i.snippet?.channelId || i.id?.channelId)
      .filter((id) => id && id !== selfId)
      .slice(0, 4);
    if (!ids.length) return [];
    const names = await api(`channels?part=snippet&id=${ids.join(",")}`, key);
    return (names.items ?? []).map((c) => ({ channelId: c.id, title: c.snippet?.title ?? c.id }));
  } catch {
    return [];
  }
}

export async function analyzeChannel(input, env) {
  const resolved = resolveChannelInput(input);
  if (!resolved) {
    throw Object.assign(new Error("invalid_channel"), { status: 400, code: "invalid_channel", detail: "Paste a channel URL, @handle or channel ID" });
  }
  const key = env?.YOUTUBE_DATA_API_KEY;
  if (!key) {
    throw Object.assign(new Error("api_key_missing"), { status: 503, code: "api_key_missing", detail: "The YouTube Data API key is not connected yet." });
  }
  const part = resolved.channelId ? `id=${resolved.channelId}` : resolved.handle ? `forHandle=@${resolved.handle}` : `forUsername=${resolved.legacy}`;
  const data = await api(`channels?part=snippet,statistics,contentDetails&${part}`, key);
  const ch = data.items?.[0];
  if (!ch) throw Object.assign(new Error("channel_not_found"), { status: 404, code: "channel_not_found" });
  const uploadsId = ch.contentDetails?.relatedPlaylists?.uploads;
  let videos = [];
  if (uploadsId) {
    const pData = await api(`playlistItems?part=contentDetails&maxResults=15&playlistId=${uploadsId}`, key);
    const ids = (pData.items ?? []).map((i) => i.contentDetails.videoId).join(",");
    if (ids) {
      const vData = await api(`videos?part=snippet,statistics&id=${ids}`, key);
      videos = (vData.items ?? []).map((v) => ({
        videoId: v.id,
        title: v.snippet?.title ?? "",
        published: v.snippet?.publishedAt ?? null,
        views: Number(v.statistics?.viewCount ?? 0),
      }));
    }
  }
  const card = buildCard(
    {
      title: ch.snippet?.title ?? null,
      channelId: ch.id,
      avatar: ch.snippet?.thumbnails?.medium?.url ?? null,
      subscribers: Number(ch.statistics?.subscriberCount ?? 0) || null,
      subscribersText: ch.statistics?.hiddenSubscriberCount ? null : `${Number(ch.statistics?.subscriberCount ?? 0).toLocaleString("en-US")} subscribers`,
    },
    videos,
    "api",
  );
  card.similarChannels = await similarChannels(card.title, card.channelId, key);
  return card;
}

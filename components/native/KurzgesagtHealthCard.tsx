// The worked example on /youtube-channel-analysis/: the analyzer's real
// output shape, computed from the 14 uploads Kurzgesagt's public feed
// exposed on 9 December 2026 — exactly the way backend/analyze.mjs computes
// a live card (same upload-cadence, average, outlier and RPM-band formulas,
// same last-12-months bucketing from one fixed "now"). The computation is
// in the component, not hard-coded numbers, so the card cannot drift from
// the method the page explains; the page's prose quotes the same figures.
import HealthCardView, { type HealthCard, type Outlier } from "./HealthCardView";
import type { UiStrings } from "@/lib/ui-strings";

const AVATAR_BASE = "https://yt3.googleusercontent.com/ytc/";
// The channel's avatar as served by Google's public avatar host for this id.
const AVATAR_ID = "AIdro_n1Ribd7LwdP_qKtqWL3ZDfIgv9M1d6g78VwpHGXVR2Ir4";
const CHANNEL = {
  title: "Kurzgesagt – In a Nutshell",
  channelId: "UCsXVk37bltHxD1rDPwtNM8Q",
  subscribers: 25_900_000,
  subscribersText: "25.9 million subscribers",
  avatar: AVATAR_BASE + AVATAR_ID + "=s900-c-k-c0x00ffffff-no-rj",
};

// The channel's public RSS feed as read on 2026-12-09: video id, view count
// and publish date per upload (feed order, newest last).
const FEED = [
  { videoId: "PXbVn-f_wuM", title: "You Will Only Like Half of This Video", views: 6_092_975, published: "2026-10-20" },
  { videoId: "35No369rmq0", title: "What If We Cool Down the Sun?", views: 1_165_927, published: "2026-10-24" },
  { videoId: "5_Fayfx2NUM", title: "How I Survived Late-Stage Cancer (A Fun Story)", views: 9_394_950, published: "2026-10-27" },
  { videoId: "KBfIo9sZbC4", title: "How Does Ketamine Work?", views: 1_092_624, published: "2026-10-29" },
  { videoId: "fEjvSbI_PT4", title: "Dying Is Complicated", views: 7_552_449, published: "2026-11-10" },
  { videoId: "Y1vEGsnNYek", title: "What Is Food Fortification?", views: 582_787, published: "2026-11-12" },
  { videoId: "NKeZ_HRk_O8", title: "Cool Down Your Room... With a FRIDGE?", views: 510_458, published: "2026-11-14" },
  { videoId: "39Hc0MZtE4w", title: "How Many People Can You Feed with a Dollar?", views: 477_834, published: "2026-11-19" },
  { videoId: "hCkyIuXEGGk", title: "What Happens If We Spin the Earth Twice as Fast?", views: 408_464, published: "2026-11-24" },
  { videoId: "3X0UcSRQOY4", title: "Something in Your Kitchen Could Save Millions of Lives!", views: 355_801, published: "2026-11-26" },
  { videoId: "or7HNFrK3Lg", title: "Something Is Very Wrong Inside Neptune", views: 8_755_900, published: "2026-12-01" },
  { videoId: "_Jm620Z6wyo", title: "This AI Company Has No Shame", views: 12_221_583, published: "2026-12-03" },
  { videoId: "Lz9FwIaCNIE", title: "There Is a Secret World Beneath Your Feet!", views: 301_415, published: "2026-12-05" },
  { videoId: "_ak28Nr7JAU", title: "Could You Have Two Hearts?", views: 1_433_891, published: "2026-12-07" },
];

// RPM bands the money calculator states: $2 low, $11 high per 1,000 views
// (backend/analyze.mjs). Health-card earnings use the same bands.
const RPM = { low: 2, high: 11 };

// The compute time of the snapshot, fixed so the server-rendered card is
// deterministic and the month buckets match the prose.
const FETCHED_AT = "2026-12-09T14:05:00Z";
const NOW = new Date(FETCHED_AT).getTime();

function computedCard(): HealthCard {
  const dated = [...FEED].sort((a, b) => (a.published < b.published ? -1 : a.published > b.published ? 1 : 0));
  const weeks = Math.max(
    0.5,
    (new Date(dated[dated.length - 1].published).getTime() - new Date(dated[0].published).getTime()) /
      (1000 * 60 * 60 * 24 * 7),
  );
  const uploadsPerWeek = +(dated.length / weeks).toFixed(2);
  const totalRecentViews = FEED.reduce((s, v) => s + v.views, 0);
  const avgViews = Math.round(totalRecentViews / FEED.length);
  const outliers: Outlier[] = [...FEED]
    .sort((a, b) => b.views - a.views)
    .slice(0, 2)
    .filter((v) => avgViews > 0 && v.views >= avgViews * 2.5)
    .map((v) => ({ videoId: v.videoId, title: v.title, views: v.views }));
  const monthMap = new Map<string, number>();
  for (const v of dated) {
    const key = v.published.slice(0, 7);
    monthMap.set(key, (monthMap.get(key) ?? 0) + v.views);
  }
  const monthlyViews: { month: string; views: number | null }[] = [];
  for (let i = 11; i >= 0; i--) {
    const key = new Date(NOW - i * 30.44 * 86400000).toISOString().slice(0, 7);
    monthlyViews.push({ month: key, views: monthMap.get(key) ?? null });
  }
  const monthlyEstimate = Math.round(avgViews * uploadsPerWeek * 4.33);
  return {
    source: "rss_fallback",
    fetchedAt: FETCHED_AT,
    dataGaps: [],
    title: CHANNEL.title,
    channelId: CHANNEL.channelId,
    avatar: CHANNEL.avatar,
    subscribers: CHANNEL.subscribers,
    subscribersText: CHANNEL.subscribersText,
    uploadsPerWeek,
    recentVideos: FEED.length,
    totalRecentViews,
    avgViewsPerVideo: avgViews,
    outliers,
    monthlyViews,
    earningsEstimate: {
      monthlyLow: Math.round((monthlyEstimate / 1000) * RPM.low),
      monthlyHigh: Math.round((monthlyEstimate / 1000) * RPM.high),
      yearlyLow: Math.round((monthlyEstimate / 1000) * RPM.low * 12),
      yearlyHigh: Math.round((monthlyEstimate / 1000) * RPM.high * 12),
    },
    similarChannels: [
      { channelId: "UCHnyfMqiRRG1u-2MsSQLbXA", title: "Veritasium" },
      { channelId: "UC6nSFpj9HTCZ5t-N3Rm3-HA", title: "Vsauce" },
      { channelId: "UCZYTClx2T1of7BRZ86-8f6Q", title: "SciShow" },
    ],
  };
}

export default function KurzgesagtHealthCard({ strings }: { strings: UiStrings }) {
  return (
    <figure className="sample-figure">
      <HealthCardView card={computedCard()} strings={strings} />
      <figcaption className="sample-tag" data-shipsite-variant="worked-example">
        The analyzer&apos;s card for this channel, computed from its public feed as of 9 Dec 2026 —
        run the tool below to repeat it live on any channel.
      </figcaption>
    </figure>
  );
}

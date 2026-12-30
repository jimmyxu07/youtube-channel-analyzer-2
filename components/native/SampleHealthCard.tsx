// The homepage's pre-rendered sample result: the tool's real output shape,
// built from one clearly labelled example channel so a first-time visitor
// sees what comes back before running the tool. Static markup, no fetch,
// no gate. The figures are illustrative, but they agree with each other and
// with the real card's math (backend/analyze.mjs: RPM bands $2–$11 per
// 1,000 views, the last 12 calendar months, one month the feed had no data
// for) so the sample reads like the result it stands for.
import HealthCardView, { type HealthCard } from "./HealthCardView";
import type { UiStrings } from "@/lib/ui-strings";

const SAMPLE_UPLOADS_PER_WEEK = 1.8;
const SAMPLE_AVG_VIEWS = 214_000;
const SAMPLE_RECENT_VIDEOS = 15;
const SAMPLE_TOTAL_VIEWS = 61_400_000;
const SAMPLE_MONTHLY_VIEWS = Math.round(SAMPLE_AVG_VIEWS * SAMPLE_UPLOADS_PER_WEEK * 4.33);
const SAMPLE_MONTH_TREND: (number | null)[] = [
  1_280_000, 1_350_000, 1_420_000, 1_310_000, 1_490_000, 1_560_000,
  1_620_000, null, 1_710_000, 1_800_000, 1_880_000, 1_960_000,
];

function rpm(views: number, band: number): number {
  return Math.round((views / 1000) * band);
}

function sampleCard(): HealthCard {
  return {
    source: "sample",
    dataGaps: [],
    title: "Solder & Signal",
    channelId: "UCsolderandsignal-sample",
    avatar: null,
    subscribers: 843_000,
    totalViews: SAMPLE_TOTAL_VIEWS,
    subscribersText: "843,000 subscribers",
    uploadsPerWeek: SAMPLE_UPLOADS_PER_WEEK,
    recentVideos: SAMPLE_RECENT_VIDEOS,
    totalRecentViews: SAMPLE_AVG_VIEWS * SAMPLE_RECENT_VIDEOS,
    avgViewsPerVideo: SAMPLE_AVG_VIEWS,
    outliers: [
      { videoId: "kB3tQ7wLx2M", title: "I built a PC inside a 1950s radio", views: 1_240_000 },
      { videoId: "cR7yTn5mK1p", title: "Why SSDs die quietly (and how to see it coming)", views: 890_000 },
    ],
    monthlyViews: Array.from({ length: 12 }, (_, i) => {
      const d = new Date(Date.now() - (11 - i) * 30.44 * 24 * 3600 * 1000);
      return { month: d.toISOString().slice(0, 7), views: SAMPLE_MONTH_TREND[i] };
    }),
    earningsEstimate: {
      monthlyLow: rpm(SAMPLE_MONTHLY_VIEWS, 2),
      monthlyHigh: rpm(SAMPLE_MONTHLY_VIEWS, 11),
      yearlyLow: rpm(SAMPLE_MONTHLY_VIEWS, 2) * 12,
      yearlyHigh: rpm(SAMPLE_MONTHLY_VIEWS, 11) * 12,
    },
    similarChannels: [
      { channelId: "UCbenchnotes-sample", title: "Bench Notes" },
      { channelId: "UCvoltverdict-sample", title: "Volt & Verdict" },
    ],
  };
}

export default function SampleHealthCard({ strings }: { strings: UiStrings }) {
  return (
    <figure className="sample-figure" data-shipsite-sample>
      <HealthCardView card={sampleCard()} strings={strings} />
      <figcaption className="sample-tag" data-shipsite-variant="sample-card">
        {strings.sampleLabel}
      </figcaption>
    </figure>
  );
}

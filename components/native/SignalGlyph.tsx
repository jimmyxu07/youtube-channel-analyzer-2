// Decorative mini-diagrams for the home page's six signal cards: a small
// code-drawn picture of the signal each card describes, so the section reads
// as charts, not a wall of text. Purely presentational (aria-hidden).
const GLYPHS: { viewBox: string; width: number; height: number; body: React.ReactNode }[] = [
  {
    // Subscriber count and total views: the two base numbers, two bars.
    viewBox: "0 0 144 80",
    width: 144,
    height: 80,
    body: (
      <>
        <rect x="10" y="34" width="22" height="36" rx="3" opacity=".55" />
        <rect x="44" y="10" width="22" height="60" rx="3" />
        <line x1="80" y1="70" x2="136" y2="70" strokeDasharray="6 6" strokeWidth="3" strokeLinecap="round" />
      </>
    ),
  },
  {
    // Average views per video: views against subscribers, with the average line.
    viewBox: "0 0 144 80",
    width: 144,
    height: 80,
    body: (
      <>
        <rect x="10" y="22" width="22" height="48" rx="3" opacity=".55" />
        <rect x="44" y="10" width="22" height="60" rx="3" />
        <line x1="80" y1="40" x2="136" y2="40" strokeDasharray="6 6" strokeWidth="3" strokeLinecap="round" />
      </>
    ),
  },
  {
    // Upload cadence: week-by-week publication ticks.
    viewBox: "0 0 144 80",
    width: 144,
    height: 80,
    body: (
      <>
        <rect x="8" y="34" width="14" height="36" rx="3" />
        <rect x="34" y="26" width="14" height="44" rx="3" />
        <rect x="60" y="34" width="14" height="36" rx="3" />
        <rect x="86" y="30" width="14" height="40" rx="3" />
        <rect x="112" y="34" width="14" height="36" rx="3" />
      </>
    ),
  },
  {
    // Channel growth rate: the trend line rather than a snapshot.
    viewBox: "0 0 144 80",
    width: 144,
    height: 80,
    body: (
      <>
        <polyline
          points="6,66 32,58 58,60 84,44 110,30 134,12"
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="134" cy="12" r="5" />
      </>
    ),
  },
  {
    // Outlier videos: one video far above the channel's average.
    viewBox: "0 0 144 80",
    width: 144,
    height: 80,
    body: (
      <>
        <rect x="10" y="46" width="16" height="24" rx="3" opacity=".55" />
        <rect x="34" y="42" width="16" height="28" rx="3" opacity=".55" />
        <rect x="58" y="48" width="16" height="22" rx="3" opacity=".55" />
        <rect x="82" y="8" width="16" height="62" rx="3" />
      </>
    ),
  },
  {
    // Similar channels and estimated earnings: a labelled estimate range.
    viewBox: "0 0 144 80",
    width: 144,
    height: 80,
    body: (
      <>
        <rect x="8" y="26" width="128" height="28" rx="4" opacity=".25" />
        <line x1="8" y1="26" x2="136" y2="26" strokeDasharray="6 6" strokeWidth="3" strokeLinecap="round" />
        <line x1="8" y1="54" x2="136" y2="54" strokeDasharray="6 6" strokeWidth="3" strokeLinecap="round" />
        <line x1="72" y1="18" x2="72" y2="62" strokeWidth="3" strokeLinecap="round" />
      </>
    ),
  },
];

export default function SignalGlyph({ index }: { index: number }) {
  const glyph = GLYPHS[index % GLYPHS.length];
  return (
    <svg
      className="item-glyph"
      viewBox={glyph.viewBox}
      width={glyph.width}
      height={glyph.height}
      fill="currentColor"
      stroke="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      {glyph.body}
    </svg>
  );
}

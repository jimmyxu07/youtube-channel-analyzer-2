// A code-drawn diagram of the three growth-chart patterns the channel-stats
// guide describes in words, so the page's long reading run has something the
// eye can land on. No image file: three SVG sparklines, one label each.
const PATTERNS = [
  {
    label: "Steady growth",
    alt: "Subscriber line climbing at an even pace, month after month",
    points: "8,64 88,56 168,46 248,34 328,22",
  },
  {
    label: "Stalled after a climb",
    alt: "Subscriber line that rises, then runs flat with no further climb",
    points: "8,66 88,52 168,36 248,32 328,32",
  },
  {
    label: "Outlier spike",
    alt: "Subscriber line flat apart from one sudden jump unrelated to recent uploads",
    points: "8,56 88,54 168,52 248,12 328,48",
  },
];

export default function GrowthPatternsFigure() {
  return (
    <figure className="rpm-figure pattern-figure">
      <div className="pattern-grid">
        {PATTERNS.map((p) => (
          <div key={p.label} className="pattern-panel">
            <svg viewBox="0 0 336 80" role="img" aria-label={p.alt}>
              <polyline
                points={p.points}
                fill="none"
                stroke="currentColor"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>{p.label}</span>
          </div>
        ))}
      </div>
      <figcaption>
        The three subscriber-line patterns the guide describes, drawn over a recent window.
      </figcaption>
    </figure>
  );
}

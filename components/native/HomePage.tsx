import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import ChannelHealthTool from "./ChannelHealthTool";
import TableFigure from "./TableFigure";
import SampleHealthCard from "./SampleHealthCard";
import SignalGlyph from "./SignalGlyph";
import type { NativeRouteProps } from "./registry";

type Cta = { label: string; href: string; primary: boolean };
type HomeSection = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
  steps?: { title: string; body: string }[];
  table?: { caption: string; columns: string[]; rows: { cells: string[] }[]; lastCheckedAt?: string };
};
type HomeContent = {
  h1: string;
  heroText: string;
  lastUpdated?: string;
  ctas?: Cta[];
  sections: HomeSection[];
  faq?: { question: string; answer: string }[];
};

import { renderRich } from "./copy";

// One glyph per signal card, matched to what the card describes (the
// GLYPHS order in SignalGlyph.tsx); unmatched titles fall back to position.
const GLYPH_BY_TITLE: Record<string, number> = {
  "Subscriber count": 0,
  "Total views": 0,
  "Average views per video": 1,
  "Upload cadence": 2,
  "Growth": 3,
  "Outlier videos": 4,
  "Similar channels": 5,
  "Earnings range": 5,
};
const glyphIndex = (title: string, i: number) => GLYPH_BY_TITLE[title] ?? i;

function SectionProse({ section }: { section: HomeSection }) {
  const besideProse = Boolean(section.items?.length) && !section.table;
  return (
    <section className="section" id={section.id}>
      <div className={besideProse ? "container prose-lead has-aside" : "container prose-lead"}>
        <h2 className="title-md">{section.title}</h2>
        <div className="prose">{renderRich(section.body)}</div>
        <div className="section-aside">
          {section.items?.map((item, i) => (
            <div key={item.title} className="item-card">
              <SignalGlyph index={glyphIndex(item.title, i)} />
              <h3>{item.title}</h3>
              <p>{renderRich(item.body)}</p>
            </div>
          ))}
          {section.table ? <TableFigure table={section.table} /> : null}
        </div>
      </div>
    </section>
  );
}

export default function HomePage({ content, config }: NativeRouteProps) {
  const copy = content as unknown as HomeContent;
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;

  const byId = new Map(copy.sections.map((s) => [s.id, s]));
  const tool = byId.get("tool");
  const how = byId.get("how-it-works");
  const limits = byId.get("limits");
  const faqSection = byId.get("faq");
  const composed = new Set(["tool", "how-it-works", "limits", "faq"]);
  const rest = copy.sections.filter((s) => !composed.has(s.id));
  const ctas = copy.ctas ?? [];

  return (
    <SiteChrome config={chrome}>
      {/* First screen: one headline line, the tool, then the intro under it. */}
      <section className="band hero-band home-hero" id="tool">
        <div className="container hero-grid">
          <div className="hero-head">
            <h1>{copy.h1}</h1>
          </div>
          <ChannelHealthTool strings={strings} />
          <div className="hero-under">
            <p className="lede">{copy.heroText}</p>
            {ctas.length ? (
              <p className="hero-aside">
                {ctas.map((cta) => (
                  <a key={cta.href} className="quiet-link" href={cta.href}>
                    {cta.label}
                  </a>
                ))}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {/* What the health card shows: the fields it reads and what each means. */}
      {tool ? (
        <section className="section" id={`health-card-${tool.id}`}>
          <div className="container prose-lead has-aside">
            <div>
              <h2 className="title-md">{tool.title}</h2>
              <div className="prose">{renderRich(tool.body)}</div>
              <div className="item-grid">
                {tool.items?.map((item, i) => (
                  <div key={item.title} className="item-card">
                    <SignalGlyph index={glyphIndex(item.title, i)} />
                    <h3>{item.title}</h3>
                    <p>{renderRich(item.body)}</p>
                  </div>
                ))}
              </div>
            </div>
            <SampleHealthCard strings={strings} />
          </div>
        </section>
      ) : null}

      {/* How it works (steps), with the limits note as a full-width callout
          beneath: as a 1fr aside beside the 2fr steps it left 225px of empty
          column (1440 finding), so the short note now leads its own row. */}
      {how ? (
        <section className="section-tight" id={how.id}>
          <div className="container">
            <h2 className="title-md">{how.title}</h2>
            <div className="prose">{renderRich(how.body)}</div>
            {how.steps?.length ? (
              <ol className="steps">
                {how.steps.map((step) => (
                  <li key={step.title}>
                    <div>
                      <strong>{step.title}</strong>
                      <p>{renderRich(step.body)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : null}
            {limits ? (
              <aside className="row-aside row-aside-wide" id={limits.id}>
                <h2 className="aside-title">{limits.title}</h2>
                <div className="prose prose-quiet">{renderRich(limits.body)}</div>
                {limits.table ? <TableFigure table={limits.table} /> : null}
              </aside>
            ) : null}
          </div>
        </section>
      ) : null}

      {rest.map((section) => (
        <SectionProse key={section.id} section={section} />
      ))}

      {/* FAQ */}
      {faqSection && copy.faq?.length ? (
        <section className="section-tight" id={faqSection.id}>
          <div className="container">
            <h2 className="title-md">{faqSection.title}</h2>
            {faqSection.body ? <div className="prose">{renderRich(faqSection.body)}</div> : null}
            {faqSection.table ? <TableFigure table={faqSection.table} /> : null}
            <div className="faq">
              {copy.faq.map((item) => (
                <details key={item.question}>
                  <summary>{item.question}</summary>
                  <p>{renderRich(item.answer)}</p>
                </details>
              ))}
            </div>
            {copy.lastUpdated ? (
              <p className="doc-updated">
                Last updated{" "}
                <time dateTime={copy.lastUpdated}>
                  {new Intl.DateTimeFormat("en-GB", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    timeZone: "UTC",
                  }).format(new Date(`${copy.lastUpdated}T00:00:00Z`))}
                </time>
              </p>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* The page ends back at the tool: the analyzer's own verb, a link that
          returns the visitor to the input on the first screen. */}
      <section className="section-tight closing-section">
        <div className="container closing-line">
          <div>
            <h2 className="title-md">{strings.homeCloseTitle}</h2>
            <p className="prose prose-quiet">{strings.homeCloseProse}</p>
          </div>
          <a className="link-btn" href="#tool">
            {strings.chAnalyzeAnother}
          </a>
        </div>
      </section>
    </SiteChrome>
  );
}

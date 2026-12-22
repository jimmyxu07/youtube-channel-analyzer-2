import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import { renderRich } from "./copy";
import TableFigure from "./TableFigure";
import GrowthPatternsFigure from "./GrowthPatternsFigure";

type Cta = { label: string; href: string; primary?: boolean };
type Section = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
  table?: {
    caption: string;
    columns: string[];
    rows: { cells: string[] }[];
  };
  diagram?: "growth-patterns";
};
type PageContent = {
  h1: string;
  heroText: string;
  ctas?: Cta[];
  sections: Section[];
  faq?: { question: string; answer: string }[];
};

// Guide page in the same family as /youtube-money-calculator/: the shared
// chrome, the green hero band, section grids and FAQ. Content only — no tool,
// no sign-in, no price; the page's ctas lead to the analyzer and back to the
// money calculator.
// A sibling-guide hand-off rendered above the closing band, supplied by the
// route (see registry): the shared guide structure never hard-codes links to
// itself, so each route points its reader where they should go next.
type RelatedGuides = { note: string; links: { label: string; href: string }[] };

export default function YoutubeChannelStatsPage({
  route,
  content,
  config,
  related,
}: NativeRouteProps & { related?: RelatedGuides }) {
  const copy = content as unknown as PageContent;
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;

  const ctas = copy.ctas ?? [];
  const primaryCta = ctas.find((c) => c.primary) ?? ctas[0];
  const secondaryCta = ctas.find((c) => c !== primaryCta);

  return (
    <SiteChrome config={chrome}>
      {/* First screen: the guide's headline and lede over the green ground,
          with the analyzer as the primary path and the calculator as the quiet one. */}
      <section className="band hero-band" id="guide">
        <div className="container">
          <h1>{copy.h1}</h1>
          <p className="ss-hint">
            Free youtube channel stats: enter a channel on the{' '}
            <a href="/">youtube channel analyzer</a> and read out subscribers, total views, video count and recent growth — public data.
          </p>
          <p className="lede">{renderRich(copy.heroText)}</p>
          <p>
            {primaryCta ? (
              <a className="btn btn-primary" href={primaryCta.href}>
                {primaryCta.label}
              </a>
            ) : null}
            {secondaryCta ? (
              <a className="quiet-link" href={secondaryCta.href}>
                {secondaryCta.label}
              </a>
            ) : null}
          </p>
        </div>
      </section>

      {/* The guide's sections: the prose leads at full container width, the
          section's figure (table or diagram) and any short item list follow
          beneath it spanning the container — a prose section never leaves an
          empty half. Longer card grids stay full width below that. */}
      {copy.sections.map((section) => {
        const hasAsideFigure = Boolean(section.table) || section.diagram === "growth-patterns";
        const fewItems = (section.items?.length ?? 0) > 0 && (section.items?.length ?? 0) <= 2;
        /* The kit's documented split rule: a SHORT aside (a couple of compact
           cards, a table of four rows or fewer) shares the row with the prose
           so no right half sits empty; a tall aside (a wide multi-row table,
           the diagram) stays beneath the prose, spanning the container. */
        const shortAside =
          (fewItems && !hasAsideFigure) ||
          (section.table !== undefined && section.table.rows.length <= 4);
        return (
          <section
            className={section.items?.length ? "section" : "section-tight"}
            id={section.id}
            key={section.id}
          >
            <div className={`container prose-lead${shortAside ? " has-aside" : ""}`}>
              <h2 className="title-md">{section.title}</h2>
              <div className="prose">{renderRich(section.body)}</div>
              {/* The figure keeps the section's evidence close: a table or
                  diagram right under the prose that explains it, with a short
                  item list reading as the section's key points. */}
              {hasAsideFigure || fewItems ? (
                <div className="section-aside">
                  {section.table ? <TableFigure table={section.table} /> : null}
                  {section.diagram === "growth-patterns" ? <GrowthPatternsFigure /> : null}
                  {fewItems
                    ? section.items?.map((item) => (
                        <div key={item.title} className="item-card">
                          <h3>{item.title}</h3>
                          <p>{renderRich(item.body)}</p>
                        </div>
                      ))
                    : null}
                </div>
              ) : null}
            </div>
            {/* The longer card grids stay full width beneath the section. */}
            {!fewItems && section.items?.length ? (
              <div className="container">
                <div className="item-grid">
                  {section.items.map((item) => (
                    <div key={item.title} className="item-card">
                      <h3>{item.title}</h3>
                      <p>{renderRich(item.body)}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        );
      })}

      {/* FAQ */}
      {copy.faq?.length ? (
        <section className="section-tight" id="faq">
          <div className="container">
            <h2 className="title-md">{strings.faqTitle}</h2>
            <div className="faq">
              {copy.faq.map((item) => (
                <details key={item.question}>
                  <summary>{item.question}</summary>
                  <p>{renderRich(item.answer)}</p>
                </details>
              ))}
            </div>
            {route.lastModified ? (
              <p className="doc-updated">
                Last updated{" "}
                <time dateTime={route.lastModified}>
                  {new Intl.DateTimeFormat("en-GB", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    timeZone: "UTC",
                  }).format(new Date(`${route.lastModified}T00:00:00Z`))}
                </time>
              </p>
            ) : null}
          </div>
        </section>
      ) : null}

      {related ? (
        <section className="section-tight" id="related-guides">
          <div className="container prose">
            <p>
              {related.note}{" "}
              {related.links.map((link, i) => (
                <span key={link.href}>
                  {i > 0 ? " " : null}
                  <a href={link.href}>{link.label}</a>
                </span>
              ))}
            </p>
          </div>
        </section>
      ) : null}

      {/* The page ends back at the analyzer, the way the calculator page does. */}
      <section className="closing-band" id="start">
        <div className="inner">
          <h2>{strings.csClosingTitle}</h2>
          {primaryCta ? (
            <p>
              <a className="btn btn-on-dark" href={primaryCta.href}>
                {primaryCta.label}
              </a>
            </p>
          ) : null}
        </div>
      </section>
    </SiteChrome>
  );
}

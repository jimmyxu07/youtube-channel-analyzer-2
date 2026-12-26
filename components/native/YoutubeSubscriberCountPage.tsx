import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import ChannelHealthTool from "./ChannelHealthTool";
import type { NativeRouteProps } from "./registry";
import { renderRich } from "./copy";
import TableFigure from "./TableFigure";

type Cta = { label: string; href: string; primary?: boolean };
type Section = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
  table?: { caption: string; columns: string[]; rows: { cells: string[] }[] };
};
type PageContent = {
  h1: string;
  heroText: string;
  ctas?: Cta[];
  sections: Section[];
  faq?: { question: string; answer: string }[];
  lastUpdated?: string;
};

// Tool landing preset in the same family as /youtube-money-calculator/ and
// /youtube-channel-stats/: the shared chrome, the green hero band with the
// analyzer embedded as the first screen, section grids and FAQ. Content only —
// the analyzer itself (already live, free, no login) does the work; no new
// tool, sign-in, upload or price.
export default function YoutubeSubscriberCountPage({ content, config }: NativeRouteProps) {
  const copy = content as unknown as PageContent;
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;

  const ctas = copy.ctas ?? [];
  const primaryCta = ctas.find((c) => c.primary) ?? ctas[0];
  const secondaryCta = ctas.find((c) => c !== primaryCta);
  const lastUpdatedLabel = copy.lastUpdated
    ? new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(`${copy.lastUpdated}T00:00:00Z`))
    : null;

  return (
    <SiteChrome config={chrome}>
      {/* First screen: the h1, the analyzer, then the lede under it — the copy
          speaks of "the analyzer above", so the tool leads the page. The
          primary CTA names that tool; it is used once, in the closing band. */}
      <section className="band hero-band" id="tool">
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1>{copy.h1}</h1>
            {lastUpdatedLabel ? (
              <p className="doc-updated">
                Last updated{" "}
                <time dateTime={copy.lastUpdated}>{lastUpdatedLabel}</time>
              </p>
            ) : null}
          </div>
          <ChannelHealthTool strings={strings} />
          <div className="hero-under">
            <p className="lede">{copy.heroText}</p>
            {secondaryCta ? (
              <p className="hero-aside">
                <a className="quiet-link" href={secondaryCta.href}>
                  {secondaryCta.label}
                </a>
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {/* The page's sections: heading, prose and one card grid per idea. */}
      {copy.sections.map((section) => (
        <section
          className={section.items?.length ? "section" : "section-tight"}
          id={section.id}
          key={section.id}
        >
          <div className="container">
            <h2 className="title-md">{section.title}</h2>
            <div className="prose">{renderRich(section.body)}</div>
            {section.items?.length ? (
              <div className="item-grid">
                {section.items.map((item) => (
                  <div key={item.title} className="item-card">
                    <h3>{item.title}</h3>
                    <p>{renderRich(item.body)}</p>
                  </div>
                ))}
              </div>
            ) : null}
            {section.table ? <TableFigure table={section.table} /> : null}
          </div>
        </section>
      ))}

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
          </div>
        </section>
      ) : null}

      {/* The page ends back at the tool, the way the guide pages do. */}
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

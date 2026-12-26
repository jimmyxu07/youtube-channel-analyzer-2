import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import { renderRich } from "./copy";
import TableFigure from "./TableFigure";

type Cta = { label: string; href: string; primary?: boolean };
type Section = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
  steps?: { title: string; body: string }[];
  table?: {
    caption: string;
    columns: string[];
    rows: { cells: string[] }[];
  };
  image?: {
    src: string;
    alt: string;
    credit: string;
    sourceUrl: string;
  };
};
type PageContent = {
  h1: string;
  heroText: string;
  lastUpdated?: string;
  ctas?: Cta[];
  sections: Section[];
  faq?: { question: string; answer: string }[];
};

// Guide page in the same family as /youtube-channel-stats/ and
// /youtube-money-calculator/: the shared chrome, the green hero band, section
// grids and FAQ. Content only — no tool, no sign-in, no price; the page's ctas
// lead to the analyzer, the channel stats guide and back to the refund policy.
export default function HowToAnalyzeChannelPage({ content, config }: NativeRouteProps) {
  const copy = content as unknown as PageContent;
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;

  const ctas = copy.ctas ?? [];
  const primaryCta = ctas.find((c) => c.primary) ?? ctas[0];
  const secondaryCta = ctas.find((c) => c !== primaryCta);

  return (
    <SiteChrome config={chrome}>
      {/* First screen: the guide's headline and lede over the green ground,
          with the analyzer as the primary path and the stats guide as the quiet one. */}
      <section className="band hero-band" id="guide">
        <div className="container">
          <h1 className="hero-h1">{copy.h1}</h1>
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

      <article>
      {/* The guide's sections. method-overview keeps its four-row table beside
          the prose (the kit's short-aside rule) with its card grid beneath;
          steps reads as prose, then its numbered walkthrough, then its photo;
          the shorter sections read as plain prose. */}
      {copy.sections.map((section) => {
        const shortAside = section.table !== undefined && section.table.rows.length <= 4;
        return (
          <section
            className={section.items?.length ? "section" : "section-tight"}
            id={section.id}
            key={section.id}
          >
            <div className={`container prose-lead${shortAside ? " has-aside" : ""}`}>
              <div>
                <h2 className="title-md">{section.title}</h2>
                <div className="prose">{renderRich(section.body)}</div>
              </div>
              {shortAside && section.table ? (
                <div className="section-aside">
                  <TableFigure table={section.table} />
                </div>
              ) : null}
              {section.steps?.length ? (
                <ol className="steps">
                  {section.steps.map((step) => (
                    <li key={step.title}>
                      <div>
                        <strong>{step.title}</strong>
                        <p>{renderRich(step.body)}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : null}
              {section.image ? (
                <figure className="media">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={section.image.src} alt={section.image.alt} loading="lazy" />
                  <figcaption>
                    Photo:{" "}
                    <a href={section.image.sourceUrl} rel="noopener noreferrer nofollow">
                      {section.image.credit}
                    </a>
                  </figcaption>
                </figure>
              ) : null}
            </div>
            {/* The signal-set card grids stay full width beneath the section. */}
            {section.items?.length && !shortAside ? (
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
                <details key={item.question} open>
                  <summary>{item.question}</summary>
                  <p>{renderRich(item.answer)}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      ) : null}
      </article>

      {/* The page ends back at the analyzer, the way the guide pages do. */}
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

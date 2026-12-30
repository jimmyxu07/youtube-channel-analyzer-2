import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import ChannelHealthTool from "./ChannelHealthTool";
import TableFigure from "./TableFigure";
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

import { renderRich } from "./copy";

export default function HomePage({ content, config }: NativeRouteProps) {
  const copy = content as unknown as {
    h1: string;
    heroText: string;
    lastUpdated?: string;
    ctas?: Cta[];
    sections: HomeSection[];
    faq?: { question: string; answer: string }[];
  };
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;
  const ctas = copy.ctas ?? [];

  // Sections render in content order. The approved composition pairs the
  // first two — "how it works" (span 7) beside "data sources" (span 5) — as
  // one row; the FAQ sits after the row, and the closing section is the
  // page's way back to the tool, so it renders last with the tool's own verb.
  const sourcesSec = copy.sections.find((s) => s.id === "data-sources");
  const rendered = copy.sections.map((section) => {
    if (section.id === "how-it-works") {
      return (
        <section className="section-tight" id={section.id} key={section.id}>
          <div className="container home-row">
            <div className="row-main">
              <h2 className="title-md">{section.title}</h2>
              <div className="prose">{renderRich(section.body)}</div>
              <ol className="steps">
                {section.steps?.map((step) => (
                  <li key={step.title}>
                    <div>
                      <strong>{step.title}</strong>
                      <p>{renderRich(step.body)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            {sourcesSec ? (
              <aside className="row-aside" id={sourcesSec.id}>
                <h2 className="title-md">{sourcesSec.title}</h2>
                <div className="prose prose-quiet">{renderRich(sourcesSec.body)}</div>
                <div className="entry-list">
                  {sourcesSec.items?.map((item) => (
                    <div key={item.title} className="entry">
                      <h3>{item.title}</h3>
                      <p>{renderRich(item.body)}</p>
                    </div>
                  ))}
                </div>
              </aside>
            ) : null}
          </div>
        </section>
      );
    }
    if (section.id === "data-sources") return null;
    if (section.id === "closing") {
      return (
        <section className="closing-band" id={section.id} key={section.id}>
          <div className="inner">
            <h2>{section.title}</h2>
            <p>{renderRich(section.body)}</p>
            <a className="btn btn-on-dark" href="#tool">
              {strings.chClosingCta}
            </a>
          </div>
        </section>
      );
    }
    return (
      <section className="section" id={section.id} key={section.id}>
        <div className="container prose-lead">
          <h2 className="title-md">{section.title}</h2>
          <div className="prose">{renderRich(section.body)}</div>
          <div className="section-aside">
            {section.items?.map((item) => (
              <div key={item.title} className="item-card">
                <h3>{item.title}</h3>
                <p>{renderRich(item.body)}</p>
              </div>
            ))}
            {section.table ? <TableFigure table={section.table} /> : null}
          </div>
        </div>
      </section>
    );
  });

  return (
    <SiteChrome config={chrome}>
      {/* First screen: one compact title line, then the health-card console
          filling the stage; the short answer sits under the tool. */}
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

      {rendered[0]}

      {/* FAQ (top-level in the approved copy) */}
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

      {rendered.slice(1)}
    </SiteChrome>
  );
}

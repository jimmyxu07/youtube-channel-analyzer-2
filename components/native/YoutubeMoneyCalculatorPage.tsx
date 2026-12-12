import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import MoneyCalculatorTool from "./MoneyCalculatorTool";
import TableFigure from "./TableFigure";
import type { NativeRouteProps } from "./registry";

type Cta = { label: string; href: string; primary: boolean };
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
    lastCheckedAt?: string;
  };
};
type PageContent = {
  h1: string;
  heroText: string;
  ctas?: Cta[];
  sections: Section[];
  faq?: { question: string; answer: string }[];
  lastUpdated?: string;
};

import { renderRich } from "./copy";


export default function YoutubeMoneyCalculatorPage({ content, config }: NativeRouteProps) {
  const copy = content as unknown as PageContent;
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;

  const byId = new Map(copy.sections.map((s) => [s.id, s]));
  const how = byId.get("how-estimates-work");
  const faqSection = byId.get("faq");
  const closing = byId.get("start-estimating");
  const rest = copy.sections.filter(
    (s) => !["how-estimates-work", "faq", "start-estimating"].includes(s.id),
  );
  const sideCta = (copy.ctas ?? []).find((c) => c.href !== "/youtube-money-calculator/");

  return (
    <SiteChrome config={chrome}>
      {/* First screen: a one-line headline, the calculator, then the lede under it. */}
      <section className="band hero-band" id="tool">
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1>{copy.h1}</h1>
          </div>
          <MoneyCalculatorTool strings={strings} />
          <div className="hero-under">
            <p className="lede">{copy.heroText}</p>
            {sideCta ? (
              <p className="hero-aside">
                <a className="quiet-link" href={sideCta.href}>
                  {sideCta.label}
                </a>
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {/* What the estimate is shown as: the three facts of the tool. */}
      {rest.map((section) => (
        <section className="section" id={section.id} key={section.id}>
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

      {/* How the estimates work: the method, steps and the RPM facts. */}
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
            {how.items?.length ? (
              <div className="item-grid">
                {how.items.map((item) => (
                  <div key={item.title} className="item-card">
                    <h3>{item.title}</h3>
                    <p>{renderRich(item.body)}</p>
                  </div>
                ))}
              </div>
            ) : null}
            {how.table ? <TableFigure table={how.table} /> : null}
          </div>
        </section>
      ) : null}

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

      {/* The page ends back at the calculator. */}
      {closing ? (
        <section className="closing-band" id={closing.id}>
          <div className="inner">
            <h2>{closing.title}</h2>
            <p>{renderRich(closing.body)}</p>
            <p>
              <a className="btn btn-on-dark" href="#tool">
                {strings.mcStartReady}
              </a>
            </p>
          </div>
        </section>
      ) : null}
    </SiteChrome>
  );
}

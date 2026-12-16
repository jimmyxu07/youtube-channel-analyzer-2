import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { formatNumber, uiStringsFor } from "@/lib/ui-strings";
import { estimateFor } from "@/lib/estimate-shared";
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
  const worked = byId.get("worked-example");
  const faqSection = byId.get("faq");
  const closing = byId.get("start-estimating");
  const rest = copy.sections.filter(
    (s) => !["how-estimates-work", "worked-example", "faq", "start-estimating"].includes(s.id),
  );

  // The worked read's RPM table: the same arithmetic as /api/estimate
  // (lib/estimate-shared), so the page and the API never disagree.
  const rpmTable = {
    caption: strings.mcTableCaption,
    columns: [strings.mcTableColViews, strings.mcTableColMonth, strings.mcTableColYear],
    rows: [10000, 100000, 320000, 1000000].map((views) => {
      const e = estimateFor(views);
      return {
        cells: [
          formatNumber(views, "en"),
          `$${formatNumber(e.monthlyLow, "en")} – $${formatNumber(e.monthlyHigh, "en")}`,
          `$${formatNumber(e.yearlyLow, "en")} – $${formatNumber(e.yearlyHigh, "en")}`,
        ],
      };
    }),
  };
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

      {/* What the estimate is shown as: the three facts of the tool. The
          prose leads on the left; its input-to-output table and cards sit
          beside it in the aside, so no screen is half empty. */}
      {rest.map((section) => (
        <section className="section" id={section.id} key={section.id}>
          <div className="container prose-lead has-aside">
            <div>
              <h2 className="title-md">{section.title}</h2>
              <div className="prose">{renderRich(section.body)}</div>
            </div>
            <div className="section-aside">
              {section.table ? <TableFigure table={section.table} /> : null}
              {section.items?.map((item) => (
                <div key={item.title} className="item-card">
                  <h3>{item.title}</h3>
                  <p>{renderRich(item.body)}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      ))}

      {/* How the estimates work and the worked read share one row: the method
          leads, the RPM table built from the tool's own arithmetic sits beside
          it (comp: prose span7 | worked-example rpm-range-rows span5). */}
      {how ? (
        <section className="section" id={how.id}>
          <div className="container row-split">
            <div>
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
              {how.table ? <TableFigure table={how.table} /> : null}
            </div>
            {worked ? (
              <div id={worked.id}>
                <h2 className="title-md">{worked.title}</h2>
                <div className="prose">{renderRich(worked.body)}</div>
                <TableFigure table={rpmTable} />
              </div>
            ) : null}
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
                {strings.mcClosingCta}
              </a>
            </p>
          </div>
        </section>
      ) : null}
    </SiteChrome>
  );
}

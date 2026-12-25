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
  aside?: string;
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
  const worked = byId.get("worked-example");
  const faqSection = byId.get("faq");
  const closing = byId.get("start-estimating");
  // Sections render in content order; worked-example rides beside
  // how-estimates-work, faq and the closing band render at the end.
  const ordered = copy.sections.filter(
    (s) => !["worked-example", "faq", "start-estimating"].includes(s.id),
  );
  const sideCta = (copy.ctas ?? []).find((c) => c.href !== "/youtube-money-calculator/");
  // These two carry short term/definition trios: they read as a ruled list,
  // not another equal-card grid (design-tell finding on the money page).
  const listItems = new Set(["estimate-limits", "social-blade-rpm"]);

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

      {/* Sections render in content order. Most read as prose with their
          table, steps or cards beside them; how-estimates-work and
          worked-example share one row, the worked read carrying its own
          low/mid/high table from the content. */}
      {ordered.map((section) =>
        section.id === "how-estimates-work" ? (
          <section className="section" id={section.id} key={section.id}>
            <div className="container row-split">
              <div>
                <h2 className="title-md">{section.title}</h2>
                <div className="prose">{renderRich(section.body)}</div>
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
              </div>
              {worked ? (
                <div id={worked.id}>
                  <h2 className="aside-title">{worked.title}</h2>
                  <div className="prose">{renderRich(worked.body)}</div>
                  {worked.table ? <TableFigure table={worked.table} /> : null}
                  {worked.aside ? <p className="fine">{renderRich(worked.aside)}</p> : null}
                </div>
              ) : null}
            </div>
          </section>
        ) : section.id === "tool" ? (
          <section className="section" id={section.id} key={section.id}>
            <div className="container prose-lead has-aside">
              <div>
                <h2 className="title-md">{section.title}</h2>
                <div className="prose">{renderRich(section.body)}</div>
                {(section.items ?? []).slice(0, 2).map((item) => (
                  <div key={item.title} className="item-card">
                    <h3>{item.title}</h3>
                    <p>{renderRich(item.body)}</p>
                  </div>
                ))}
              </div>
              <div className="section-aside">
                {section.table ? <TableFigure table={section.table} /> : null}
                {(section.items ?? [])[2] ? (
                  <div className="item-card">
                    <h3>{section.items![2].title}</h3>
                    <p>{renderRich(section.items![2].body)}</p>
                  </div>
                ) : null}
              </div>
            </div>
          </section>
        ) : section.id === "how-to-use" ? (
          <section className="section" id={section.id} key={section.id}>
            <div className="container prose-lead has-aside">
              <div>
                <h2 className="title-md">{section.title}</h2>
                <div className="prose">{renderRich(section.body)}</div>
                {section.table ? <TableFigure table={section.table} /> : null}
              </div>
              <div className="section-aside">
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
              </div>
            </div>
          </section>
        ) : listItems.has(section.id) ? (
          <section className="section" id={section.id} key={section.id}>
            <div className="container prose-lead">
              <h2 className="title-md">{section.title}</h2>
              <div className="prose">{renderRich(section.body)}</div>
              {section.aside ? <p className="fine">{renderRich(section.aside)}</p> : null}
              {section.table ? <TableFigure table={section.table} /> : null}
              {section.items?.length ? (
                <ul className="fact-list">
                  {section.items.map((item) => (
                    <li key={item.title}>
                      <strong>{item.title}</strong>
                      <p>{renderRich(item.body)}</p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </section>
        ) : (
          <section className="section" id={section.id} key={section.id}>
            <div className="container prose-lead has-aside">
              <div>
                <h2 className="title-md">{section.title}</h2>
                <div className="prose">{renderRich(section.body)}</div>
                {section.aside ? <p className="fine">{renderRich(section.aside)}</p> : null}
              </div>
              <div className="section-aside">
                {section.table ? <TableFigure table={section.table} /> : null}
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
                {section.items?.map((item) => (
                  <div key={item.title} className="item-card">
                    <h3>{item.title}</h3>
                    <p>{renderRich(item.body)}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        ),
      )}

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

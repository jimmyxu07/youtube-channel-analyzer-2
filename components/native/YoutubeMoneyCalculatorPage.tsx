import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import MoneyCalculatorTool from "./MoneyCalculatorTool";
import TableFigure from "./TableFigure";
import type { NativeRouteProps } from "./registry";
import { renderRich } from "./copy";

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

export default function YoutubeMoneyCalculatorPage({ content, config }: NativeRouteProps) {
  const copy = content as unknown as PageContent;
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;

  const sideCta = (copy.ctas ?? []).find((c) => c.href !== "/youtube-money-calculator/");
  // Sections carrying titled factor/term items read as a ruled definition
  // list (fact-list), not another equal-card grid.
  const listItems = new Set(["estimate-limits", "social-blade-rpm", "cpm-factors"]);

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
            <p className="lede">{renderRich(copy.heroText)}</p>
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

      <article>
        {/* Sections render in the content file's own order, so a Studio
            reorder moves the page with it; each block maps to its shape. */}
        {copy.sections.map((section) => {
          if (section.id === "how-estimates-work") {
            return (
              <section className="section" id={section.id} key={section.id}>
                <div className="container prose-lead">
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
              </section>
            );
          }
          if (section.id === "worked-example") {
            return (
              <section className="section" id={section.id} key={section.id}>
                <div className="container prose-lead">
                  <h2 className="title-md">{section.title}</h2>
                  <div className="prose">{renderRich(section.body)}</div>
                  {section.table ? <TableFigure table={section.table} /> : null}
                  {section.aside ? <p className="fine">{renderRich(section.aside)}</p> : null}
                </div>
              </section>
            );
          }
          if (listItems.has(section.id)) {
            return (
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
            );
          }
          if (section.id === "start") {
            // The closing band renders at its content position: the page
            // ends back at the calculator with the tool's own verb.
            return (
              <section className="closing-band" id={section.id} key={section.id}>
                <div className="inner">
                  <h2>{section.title}</h2>
                  <p>{renderRich(section.body)}</p>
                  <p>
                    <a className="btn btn-on-dark" href="#tool">
                      {strings.mcClosingCta}
                    </a>
                  </p>
                </div>
              </section>
            );
          }
          // Fallback for any section the content file adds later: prose with
          // whatever figure it carries.
          return (
            <section className="section" id={section.id} key={section.id}>
              <div className="container prose-lead">
                <h2 className="title-md">{section.title}</h2>
                <div className="prose">{renderRich(section.body)}</div>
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
                {section.aside ? <p className="fine">{renderRich(section.aside)}</p> : null}
              </div>
            </section>
          );
        })}

        {/* FAQ — driven by copy.faq; the reading flow above never repeats it. */}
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
      </article>
    </SiteChrome>
  );
}

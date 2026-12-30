import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import MoneyCalculatorTool from "./MoneyCalculatorTool";
import TableFigure from "./TableFigure";
import SectionFigure from "./SectionFigure";
import type { SectionImage } from "./SectionFigure";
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
  image?: SectionImage;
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

// The earnings-calculator page: the calculator leads the first screen (typed
// views estimate in the browser), the lede sits under it, and the sections
// read the assumptions and a worked example in the content's own order. The
// closing band hands the visitor back to the calculator above.
export default function YoutubeMoneyCalculatorPage({ content, config }: NativeRouteProps) {
  const copy = content as unknown as PageContent;
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;

  const sideCtas = (copy.ctas ?? []).filter((c) => c.href !== "/youtube-money-calculator/");
  // Titled factor items read as a ruled definition list (fact-list), not
  // another equal-card grid.
  const listItems = new Set(["assumptions", "what-changes-the-estimate"]);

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
            {sideCtas.length ? (
              <p className="hero-aside">
                {sideCtas.map((cta, i) => (
                  <span key={cta.href}>
                    {i > 0 ? <span aria-hidden="true"> · </span> : null}
                    <a className="quiet-link" href={cta.href}>
                      {cta.label}
                    </a>
                  </span>
                ))}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <article>
        {/* Sections render in the content file's own order, so a Studio
            reorder moves the page with it; each block maps to its shape. */}
        {copy.sections.map((section) => {
          if (listItems.has(section.id)) {
            // Assumptions: prose, the ruled factor list, the section's
            // picture beside on desktop.
            return (
              <section className="section" id={section.id} key={section.id}>
                <div className={`container prose-lead${section.image ? " has-aside" : ""}`}>
                  <h2 className="title-md">{section.title}</h2>
                  <div className="prose">
                    {renderRich(section.body)}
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
                  {section.image ? (
                    <div className="section-aside">
                      <SectionFigure image={section.image} strings={strings} />
                    </div>
                  ) : null}
                </div>
              </section>
            );
          }
          if (section.steps?.length) {
            // A numbered method: steps in the reading column, the picture
            // beside on desktop.
            return (
              <section className="section" id={section.id} key={section.id}>
                <div className={`container prose-lead${section.image ? " has-aside" : ""}`}>
                  <h2 className="title-md">{section.title}</h2>
                  <div className="prose">
                    {renderRich(section.body)}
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
                  </div>
                  {section.image ? (
                    <div className="section-aside">
                      <SectionFigure image={section.image} strings={strings} />
                    </div>
                  ) : null}
                </div>
              </section>
            );
          }
          // Prose section (and any shape the content adds later), with its
          // figure beside on desktop when it carries one.
          return (
            <section
              className={section.image ? "section" : "section-tight"}
              id={section.id}
              key={section.id}
            >
              <div className={section.image ? "container prose-lead has-aside" : "container doc-col"}>
                <h2 className="title-md">{section.title}</h2>
                <div className="prose">{renderRich(section.body)}</div>
                {section.table ? <TableFigure table={section.table} /> : null}
                {section.image ? (
                  <div className="section-aside">
                    <SectionFigure image={section.image} strings={strings} />
                  </div>
                ) : null}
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

      {/* The page ends back at the calculator with the tool's own verb. */}
      <section className="closing-band">
        <div className="inner">
          <h2>{strings.mcClosingTitle}</h2>
          <p>
            <a className="btn btn-on-dark" href="#tool">
              {strings.mcClosingCta}
            </a>
          </p>
        </div>
      </section>
    </SiteChrome>
  );
}

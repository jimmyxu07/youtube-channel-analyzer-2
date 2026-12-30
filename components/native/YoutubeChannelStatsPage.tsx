import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import { renderRich } from "./copy";
import TableFigure from "./TableFigure";
import SectionFigure, { type SectionImage } from "./SectionFigure";

type Cta = { label: string; href: string; primary?: boolean };
type Step = { title: string; body: string };
type Section = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
  table?: {
    caption: string;
    columns: string[];
    rows: { cells: string[] }[];
    lastCheckedAt?: string;
  };
  steps?: Step[];
  image?: SectionImage;
};
type PageContent = {
  h1: string;
  heroText: string;
  ctas?: Cta[];
  sections: Section[];
  faq?: { question: string; answer: string }[];
};

// A sibling-guide hand-off rendered above the closing band, supplied by the
// route (see registry): the shared guide structure never hard-codes links to
// itself, so each route points its reader where they should go next.
type RelatedGuides = { note: string; links: { label: string; href: string }[] };

// Guide page in the analyzer's family: no tool lives here, so the tool is
// linked to by name where the reader is ready, never embedded. The sections
// follow the reading questions — what each public number means (table as the
// quick version, notes as the judgement), how to read a channel in order
// (numbered steps beside the photo), where to run it — then the FAQ answers
// close, and the closing band hands the reader to the analyzer with its own
// verb. Every heading and sentence comes from the approved copy.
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
      {/* First screen: the guide's headline over the reading column, with the
          analyzer as the named primary path and the calculator as the quiet one. */}
      <section className="band hero-band" id="guide">
        <div className="container doc-col">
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
        </div>
      </section>

      <article>
        {copy.sections.map((section) => {
          {/* The content's faq section introduces the questions, so the
              answers render inside it — no second FAQ heading. */}
          if (section.id === "faq") {
            return (
              <section className="section-tight" id={section.id} key={section.id}>
                <div className="container prose-lead">
                  <h2 className="title-md">{section.title}</h2>
                  <div className="prose">{renderRich(section.body)}</div>
                </div>
                <div className="container">
                  <div className="faq">
                    {copy.faq?.map((item) => (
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
            );
          }

          {/* The reading flow: prose first, the section's evidence (a quick
              table, numbered steps with the photo beside them) at its own
              width, labelled metric notes below. */}
          return (
            <section className="section" id={section.id} key={section.id}>
              {section.steps?.length && section.image ? (
                <div className="container prose-lead">
                  <h2 className="title-md">{section.title}</h2>
                  <div className="steps-with-aside">
                    <div className="prose">
                      {renderRich(section.body)}
                      <ol className="steps">
                        {section.steps.map((step) => (
                          <li key={step.title}>
                            <h3>{step.title}</h3>
                            <p>{renderRich(step.body)}</p>
                          </li>
                        ))}
                      </ol>
                    </div>
                    <aside className="steps-aside">
                      <SectionFigure image={section.image} strings={strings} />
                    </aside>
                  </div>
                </div>
              ) : (
                <div className="container prose-lead">
                  <h2 className="title-md">{section.title}</h2>
                  <div className="prose">{renderRich(section.body)}</div>
                </div>
              )}

              {section.table ? (
                <div className="container">
                  <TableFigure table={section.table} />
                </div>
              ) : null}

              {section.items?.length ? (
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
      </article>

      {/* The page ends back at the analyzer, the tool's own verb. */}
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

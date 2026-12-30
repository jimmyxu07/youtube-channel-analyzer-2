import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import { renderRich } from "./copy";
import SectionFigure, { type SectionImage } from "./SectionFigure";

type Cta = { label: string; href: string; primary?: boolean };
type Section = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
  steps?: { title: string; body: string }[];
  image?: SectionImage;
};
type PageContent = {
  h1: string;
  heroText: string;
  ctas?: Cta[];
  sections: Section[];
  faq?: { question: string; answer: string }[];
};

// The how-to guide: an editorial hero (title and lead beside the desk
// photograph that belongs to the worked example), the reading sections in the
// visitor's question order, the six steps as plain numbered rows, the worked
// example's figures paired with labels in a ledger, and the analyzer handed
// over by name — never embedded. Every heading and sentence is approved copy.
export default function HowToAnalyzeChannelPage({ route, content, config }: NativeRouteProps) {
  const copy = content as unknown as PageContent;
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;

  const ctas = copy.ctas ?? [];
  const primaryCta = ctas.find((c) => c.primary) ?? ctas[0];
  const secondaryCta = ctas.find((c) => c !== primaryCta);
  const workedExample = copy.sections.find((s) => s.id === "worked-example");
  const heroFigure = workedExample?.image;

  return (
    <SiteChrome config={chrome}>
      <section className="band hero-band" id="guide">
        <div className="container guide-hero-grid">
          <div>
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
          {heroFigure ? <SectionFigure image={heroFigure} strings={strings} /> : null}
        </div>
      </section>

      <article>
        {copy.sections.map((section) => {
          {/* The four questions a plain count cannot answer, as ledger rows. */}
          if (section.id === "what-analyzing-covers") {
            return (
              <section className="section-tight" id={section.id} key={section.id}>
                <div className="container prose-lead">
                  <h2 className="title-md">{section.title}</h2>
                  <div className="prose">{renderRich(section.body)}</div>
                </div>
                <div className="container">
                  <ul className="fact-list">
                    {section.items?.map((item) => (
                      <li key={item.title}>
                        <strong>{item.title}</strong>
                        <p>{renderRich(item.body)}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            );
          }

          {/* The six steps: plain numbered rows, the copy's own "1." prefix
              dropped so the list renders one plain number, not two. */}
          if (section.id === "steps") {
            return (
              <section className="section" id={section.id} key={section.id}>
                <div className="container prose-lead">
                  <h2 className="title-md">{section.title}</h2>
                  <div className="prose">{renderRich(section.body)}</div>
                  <ol className="steps">
                    {section.steps?.map((step) => (
                      <li key={step.title}>
                        <h3>{step.title.replace(/^\d+\.\s*/, "")}</h3>
                        <p>{renderRich(step.body)}</p>
                      </li>
                    ))}
                  </ol>
                </div>
              </section>
            );
          }

          {/* The worked example: the reading beside its own figures, paired
              with labels in the night-audit ledger. */}
          if (section.id === "worked-example" && workedExample) {
            return (
              <section className="section" id={workedExample.id} key={section.id}>
                <div className="container prose-lead has-aside">
                  <h2 className="title-md">{section.title}</h2>
                  <div className="prose-col">
                    <div className="prose">{renderRich(section.body)}</div>
                  </div>
                  <div className="section-aside">
                    <dl className="ledger" aria-label="The worked example's channel figures">
                      <div>
                        <dt>Subscribers</dt>
                        <dd>120,000</dd>
                      </div>
                      <div>
                        <dt>New subscribers a month</dt>
                        <dd>2,400</dd>
                      </div>
                      <div>
                        <dt>Uploads, last 90 days</dt>
                        <dd>18</dd>
                      </div>
                      <div>
                        <dt>Average views per video</dt>
                        <dd>45,000</dd>
                      </div>
                      <div>
                        <dt>Engagement rate</dt>
                        <dd>3.1%</dd>
                      </div>
                    </dl>
                  </div>
                </div>
              </section>
            );
          }

          {/* The last section is the hand-off: its one line points at the
              analyzer by name, then the FAQ closes, then the band. */}
          if (section.id === "closing") {
            return (
              <section className="section-tight" id={section.id} key={section.id}>
                <div className="container prose">
                  <p>{renderRich(section.body)}</p>
                </div>
              </section>
            );
          }

          return (
            <section className="section-tight" id={section.id} key={section.id}>
              <div className="container prose-lead">
                <h2 className="title-md">{section.title}</h2>
                <div className="prose">{renderRich(section.body)}</div>
              </div>
            </section>
          );
        })}

        {/* The FAQ renders before the closing line, so the page still ends
            back at the analyzer's own verb. */}
        <section className="section-tight" id="faq">
          <div className="container prose-lead">
            <h2 className="title-md">{strings.faqTitle}</h2>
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
      </article>

      {/* The page ends back at the analyzer, the tool's own verb. */}
      <section className="closing-band" id="start">
        <div className="inner">
          <h2>{strings.chClosingTitle}</h2>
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

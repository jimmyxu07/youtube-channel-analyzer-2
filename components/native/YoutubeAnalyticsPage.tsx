import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import { renderRich } from "./copy";

type Cta = { label: string; href: string; primary?: boolean };
type Step = { title: string; body: string };
type Section = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
  steps?: Step[];
};
type PageContent = {
  h1: string;
  heroText: string;
  ctas?: Cta[];
  sections: Section[];
  faq?: { question: string; answer: string }[];
  lastUpdated?: string;
};

// The Studio analytics guide: where the reports live (steps), the numbers
// that change decisions as a term/definition readout, what stays private,
// then the action into the public checker. A guide, not a tool page: the
// analyzer is linked by name, not carried again. Sections render in the
// content file's own order, each read from the container's shared edge, so
// a Studio reorder moves the page with it.
export default function YoutubeAnalyticsPage({
  content,
  config,
}: NativeRouteProps) {
  const copy = content as unknown as PageContent;
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;

  const ctas = copy.ctas ?? [];
  const primaryCta = ctas.find((c) => c.primary) ?? ctas[0];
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
      <section className="band hero-band">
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

      {copy.sections.map((section) => (
        <section className="section" id={section.id} key={section.id}>
          <div className="container">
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
            {section.items?.length ? (
              <ul className="plain-list">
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
      ))}

      {/* Internal link to the German analyzer, inserted here in the
          component so the approved copy in content/youtube-analytics.json
          stays untouched. */}
      <section className="section-tight" id="analyzer-in-german">
        <div className="container">
          <p>
            The same analyzer also runs in German at{" "}
            <a href="/youtube-kanal-analyse/">youtube kanal analyse</a>.
          </p>
        </div>
      </section>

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

      <section className="closing-band">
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

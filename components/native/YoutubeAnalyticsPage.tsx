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

// The Studio analytics guide: where the reports live (steps), the five
// numbers that change decisions as a term/definition readout, what stays
// private, then the action into the public checker. A guide, not a tool
// page: the analyzer is linked by name, not carried again.
export default function YoutubeAnalyticsPage({
  content,
  config,
}: NativeRouteProps) {
  const copy = content as unknown as PageContent;
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;

  const byId = new Map(copy.sections.map((s) => [s.id, s]));
  const where = byId.get("where");
  const whichMatter = byId.get("which-matter");
  const publicPrivate = byId.get("public-vs-private");
  const start = byId.get("start");
  const composed = new Set(["where", "which-matter", "public-vs-private", "start"]);
  const rest = copy.sections.filter((s) => !composed.has(s.id));

  const ctas = copy.ctas ?? [];
  const primaryCta = ctas.find((c) => c.primary) ?? ctas[0];
  const secondaryCta = ctas.find((c) => c !== primaryCta);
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

      {/* Where the reports live: the path through Studio, numbered. */}
      {where ? (
        <section className="section" id={where.id}>
          <div className="container">
            <h2 className="title-md">{where.title}</h2>
            <div className="prose">{renderRich(where.body)}</div>
            {where.steps?.length ? (
              <ol className="steps">
                {where.steps.map((step) => (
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
      ) : null}

      {/* The numbers that matter: a term/definition readout, one row per
          number — space-separated rows on one filled panel, no divider
          lines; the rows restack as labelled blocks on a phone. */}
      {whichMatter ? (
        <section className="section" id={whichMatter.id}>
          <div className="container">
            <h2 className="title-md">{whichMatter.title}</h2>
            <div className="prose">{renderRich(whichMatter.body)}</div>
            {whichMatter.items?.length ? (
              <ul className="plain-list">
                {whichMatter.items.map((item) => (
                  <li key={item.title}>
                    <strong>{item.title}</strong>
                    <p>{renderRich(item.body)}</p>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </section>
      ) : null}

      {publicPrivate ? (
        <section className="section-tight" id={publicPrivate.id}>
          <div className="container doc-col">
            <h2 className="title-md">{publicPrivate.title}</h2>
            <div className="prose">{renderRich(publicPrivate.body)}</div>
          </div>
        </section>
      ) : null}

      {start ? (
        <section className="section-tight" id={start.id}>
          <div className="container doc-col">
            <h2 className="title-md">{start.title}</h2>
            <div className="prose">{renderRich(start.body)}</div>
          </div>
        </section>
      ) : null}

      {rest.map((section) => (
        <section className="section-tight" id={section.id} key={section.id}>
          <div className="container doc-col">
            <h2 className="title-md">{section.title}</h2>
            <div className="prose">{renderRich(section.body)}</div>
          </div>
        </section>
      ))}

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

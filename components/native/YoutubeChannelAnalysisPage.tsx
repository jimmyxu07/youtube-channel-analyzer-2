import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import ChannelHealthTool from "./ChannelHealthTool";
import type { NativeRouteProps } from "./registry";
import { renderRich } from "./copy";
import TableFigure from "./TableFigure";

type Cta = { label: string; href: string; primary?: boolean };
type Section = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
  table?: { caption: string; columns: string[]; rows: { cells: string[] }[] };
};
type PageContent = {
  h1: string;
  heroText: string;
  ctas?: Cta[];
  sections: Section[];
  faq?: { question: string; answer: string }[];
  lastUpdated?: string;
  heroHint?: string;
};

// The in-depth analysis page: the real analyzer (the same component the home
// page uses) leads the first screen; below it the page reads the card's full
// field set, a worked example from the card's own output, the honest limits
// of public data, then the action back into the tool.
export default function YoutubeChannelAnalysisPage({
  content,
  config,
}: NativeRouteProps) {
  const copy = content as unknown as PageContent;
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;

  const byId = new Map(copy.sections.map((s) => [s.id, s]));
  const whatYouGet = byId.get("what-you-get");
  const workedExample = byId.get("worked-example");
  const limits = byId.get("limits");
  const start = byId.get("start");
  const composed = new Set(["what-you-get", "worked-example", "limits", "start"]);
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
      {/* First screen: h1, the analyzer, then the lede under it — the copy
          speaks of the card the tool returns, so the tool leads. The primary
          CTA is used once, in the closing band. */}
      <section className="band hero-band" id="tool">
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1>{copy.h1}</h1>
            {copy.heroHint ? <p className="doc-updated">{copy.heroHint}</p> : null}
            {lastUpdatedLabel ? (
              <p className="doc-updated">
                Last updated{" "}
                <time dateTime={copy.lastUpdated}>{lastUpdatedLabel}</time>
              </p>
            ) : null}
          </div>
          <ChannelHealthTool strings={strings} />
          <div className="hero-under">
            <p className="lede">{copy.heroText}</p>
            {secondaryCta ? (
              <p className="hero-aside">
                <a className="quiet-link" href={secondaryCta.href}>
                  {secondaryCta.label}
                </a>
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {/* What the health card shows: the field set as cards. */}
      <article>
      {whatYouGet ? (
        <section className="section" id={whatYouGet.id}>
          <div className="container">
            <h2 className="title-md">{whatYouGet.title}</h2>
            <div className="prose">{renderRich(whatYouGet.body)}</div>
            {whatYouGet.items?.length ? (
              <div className="item-grid">
                {whatYouGet.items.map((item) => (
                  <div key={item.title} className="item-card">
                    <h3>{item.title}</h3>
                    <p>{renderRich(item.body)}</p>
                  </div>
                ))}
              </div>
            ) : null}
            {whatYouGet.table ? <TableFigure table={whatYouGet.table} /> : null}
          </div>
        </section>
      ) : null}

      {/* Worked example: the card's own output for one pasted channel, as a
          two-up data grid on desktop, stacked cards on a phone. */}
      {workedExample ? (
        <section className="section-tight" id={workedExample.id}>
          <div className="container">
            <h2 className="title-md">{workedExample.title}</h2>
            <div className="prose">{renderRich(workedExample.body)}</div>
            {workedExample.items?.length ? (
              <div className="split">
                {workedExample.items.map((item) => (
                  <div key={item.title} className="item-card">
                    <h3>{item.title}</h3>
                    <p>{renderRich(item.body)}</p>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {limits ? (
        <section className="section-tight" id={limits.id}>
          <div className="container doc-col">
            <h2 className="title-md">{limits.title}</h2>
            <div className="prose prose-quiet">{renderRich(limits.body)}</div>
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
        <section
          className={section.items?.length ? "section" : "section-tight"}
          id={section.id}
          key={section.id}
        >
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
      </article>

      {/* The page ends back at the tool. */}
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

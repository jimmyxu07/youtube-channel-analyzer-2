// /keyword-tool-youtube/ — the keyword tool leads; the copy below answers
// "why no volume numbers", "how to find keywords" and the FAQ in that order,
// then the page ends back at the tool with its own verb.
import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import KeywordSuggesterTool from "./KeywordSuggesterTool";
import type { NativeRouteProps } from "./registry";
import { renderRich } from "./copy";

type Cta = { label: string; href: string; primary: boolean };
type Item = { title: string; body: string };
type Section = { id: string; title: string; body: string; items?: Item[]; steps?: Item[] };
type PageContent = {
  h1: string;
  heroText: string;
  ctas?: Cta[];
  sections: Section[];
  faq?: { question: string; answer: string }[];
  lastUpdated?: string;
};

export default function KeywordToolYoutubePage({ content, config }: NativeRouteProps) {
  const copy = content as unknown as PageContent;
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;
  // The page's own CTA is the tool itself; anything else rides beside the lede.
  const sideCtas = (copy.ctas ?? []).filter((c) => c.href !== "/keyword-tool-youtube/");

  return (
    <SiteChrome config={chrome}>
      <section className="band hero-band" id="tool">
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1>{copy.h1}</h1>
          </div>
          <KeywordSuggesterTool strings={strings} />
          <div className="hero-under">
            <p className="lede">{renderRich(copy.heroText)}</p>
            {sideCtas.length ? (
              <div className="hero-aside">
                {sideCtas.map((cta) => (
                  <a key={cta.href} className="quiet-link" href={cta.href}>
                    {cta.label}
                  </a>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <article>
        {copy.sections.map((section) => {
          // Steps read as one numbered method; items read as a short list;
          // everything else is prose on the reading column.
          if (section.steps?.length) {
            return (
              <section className="section-tight" id={section.id} key={section.id}>
                <div className="container doc-col">
                  <h2 className="title-md">{section.title}</h2>
                  <div className="prose">
                    <p>{renderRich(section.body)}</p>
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
                </div>
              </section>
            );
          }
          if (section.items?.length) {
            return (
              <section className="section-tight" id={section.id} key={section.id}>
                <div className="container doc-col">
                  <h2 className="title-md">{section.title}</h2>
                  <div className="prose">
                    <p>{renderRich(section.body)}</p>
                    <ul className="fact-list">
                      {section.items.map((item) => (
                        <li key={item.title}>
                          <strong>{item.title}</strong>
                          <p>{renderRich(item.body)}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>
            );
          }
          return (
            <section className="section-tight" id={section.id} key={section.id}>
              <div className="container doc-col">
                <h2 className="title-md">{section.title}</h2>
                <div className="prose">{renderRich(section.body)}</div>
              </div>
            </section>
          );
        })}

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

      <section className="closing-band">
        <div className="inner">
          <h2>{strings.kwClosingTitle}</h2>
          <p>
            <a className="btn btn-on-dark" href="#tool">
              {strings.kwClosingCta}
            </a>
          </p>
        </div>
      </section>
    </SiteChrome>
  );
}

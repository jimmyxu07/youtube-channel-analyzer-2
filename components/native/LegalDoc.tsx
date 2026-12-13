import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { renderRich } from "./copy";
import { uiStringsFor } from "@/lib/ui-strings";

// Legal / policy pages: one document reader — h1, lede, dated sections, FAQ.
// Each policy page wraps this with its own copy and its own h1, and links to
// the tool by name in the lede, as the plan's page-role rule asks.
export function LegalDoc({
  config,
  copy,
}: {
  config: ChromeConfig;
  copy: {
    h1: string;
    heroText?: string;
    lastUpdated?: string;
    sections: {
      id: string;
      title: string;
      body: string;
      items?: { title: string; body: string }[];
    }[];
    faq?: { question: string; answer: string }[];
  };
}) {
  const strings = uiStringsFor(config.language);
  return (
    <SiteChrome config={config}>
      <section className="band hero-band" id="policy">
        <div className="container narrow">
          <h1>{copy.h1}</h1>
          {copy.heroText ? <p className="lede">{copy.heroText}</p> : null}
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
      <section className="section" id="policy-body">
        <div className="doc-inner">
          {copy.sections.map((section) => (
            <section key={section.id} id={section.id} className="doc-section">
              <h2>{section.title}</h2>
              <p>{renderRich(section.body)}</p>
              {section.items?.length ? (
                <dl className="doc-items">
                  {section.items.map((item) => (
                    <div key={item.title}>
                      <dt>{item.title}</dt>
                      <dd>{renderRich(item.body)}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </section>
          ))}
          {copy.faq?.length ? (
            <section className="doc-section doc-faq">
              <h2>{strings.faqTitle}</h2>
              <dl className="faq-list">
                {copy.faq.map((item) => (
                  <div key={item.question} className="faq-item">
                    <dt>{item.question}</dt>
                    <dd>{renderRich(item.answer)}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}
        </div>
      </section>
    </SiteChrome>
  );
}

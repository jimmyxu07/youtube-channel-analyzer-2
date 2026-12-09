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
    sections: { id: string; title: string; body: string }[];
    faq?: { question: string; answer: string }[];
  };
}) {
  const strings = uiStringsFor(config.language);
  return (
    <SiteChrome config={config}>
      <main id="main" className="doc-page">
        <div className="doc-inner">
          <h1 className="doc-h1">{copy.h1}</h1>
          {copy.heroText ? <p className="doc-lede">{copy.heroText}</p> : null}
          {copy.sections.map((section) => (
            <section key={section.id} className="doc-section">
              <h2>{section.title}</h2>
              <p>{renderRich(section.body)}</p>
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
      </main>
    </SiteChrome>
  );
}

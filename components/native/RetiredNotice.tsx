import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { renderRich } from "./copy";

type Cta = { label: string; href: string; primary?: boolean };

// A page that moved or was removed: the notice and its one action (when the
// copy names one) in the band, then the two short prose sections in the
// reading column. No tool, no cards, no repeated buttons — the content's
// order is the notice's order, and the links its copy carries are the only
// way back in.
export function RetiredNotice({
  config,
  copy,
}: {
  config: ChromeConfig;
  copy: {
    h1: string;
    heroText?: string;
    ctas?: Cta[];
    sections: { id: string; title: string; body: string; items?: { title: string; body: string }[] }[];
    faq?: { question: string; answer: string }[];
  };
}) {
  const ctas = copy.ctas ?? [];
  const primary = ctas.find((c) => c.primary) ?? ctas[0];
  return (
    <SiteChrome config={config}>
      <section className="band hero-band" id="notice">
        <div className="container narrow">
          <h1>{copy.h1}</h1>
          {copy.heroText ? <p className="lede">{renderRich(copy.heroText)}</p> : null}
          {primary ? (
            <p className="band-cta">
              <a className="btn btn-primary" href={primary.href}>
                {primary.label}
              </a>
            </p>
          ) : null}
        </div>
      </section>
      <section className="section" id="notice-body">
        <div className="doc-inner">
          {copy.sections.map((section) => (
            <section key={section.id} id={section.id} className="doc-section">
              <h2>{section.title}</h2>
              <p>{renderRich(section.body)}</p>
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
            </section>
          ))}
          {copy.faq?.length ? (
            <section className="doc-section doc-faq">
              <h2>FAQ</h2>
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

import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { renderRich } from "./copy";
import { uiStringsFor } from "@/lib/ui-strings";

// Legal / policy pages: one document reader — h1, lede, the page's own quiet
// link (or primary button on the refund page), dated sections, tables and FAQ.
// Each policy page wraps this with its own copy and its own h1.
type Cta = { label: string; href: string; primary?: boolean };
type LegalTable = { caption: string; columns: string[]; rows: string[][] };

export function LegalDoc({
  config,
  copy,
}: {
  config: ChromeConfig;
  copy: {
    h1: string;
    heroText?: string;
    lastUpdated?: string;
    ctas?: Cta[];
    sections: {
      id: string;
      title: string;
      body: string;
      items?: { title: string; body: string }[];
      table?: LegalTable;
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
          {copy.ctas?.length ? (
            <p className="doc-ctas">
              {copy.ctas.map((cta) =>
                cta.primary ? (
                  <a key={cta.href} className="btn btn-primary" href={cta.href} data-cta="primary">
                    {cta.label}
                  </a>
                ) : (
                  <a key={cta.href} className="link-btn" href={cta.href}>
                    {cta.label}
                  </a>
                ),
              )}
            </p>
          ) : null}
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
              {section.table ? (
                <table className="doc-table">
                  <caption>{section.table.caption}</caption>
                  <thead>
                    <tr>
                      {section.table.columns.map((column) => (
                        <th key={column}>{column}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {section.table.rows.map((row) => (
                      <tr key={row[0]}>
                        {row.map((cell) => (
                          <td key={cell}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
              {section.items?.length ? (
                <ul className="doc-items">
                  {section.items.map((item) => (
                    <li key={item.title}>
                      <h3>{item.title}</h3>
                      <p>{renderRich(item.body)}</p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
          {copy.faq?.length ? (
            <section className="doc-section doc-faq" id="faq">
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

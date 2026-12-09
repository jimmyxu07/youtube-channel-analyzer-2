import { Section, Points, Closing } from "../Layout";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import type { PageContent } from "../../lib/content";
import { uiStringsFor } from "../../lib/ui-strings";
import { renderCopy } from "../../lib/renderCopy";
function Paras({ text }: { text: string }) {
  return (
    <>
      {text
        .split("\n\n")
        .filter((p) => p.trim())
        .map((p, i) => (
          <p key={i} className="prose">
            {renderCopy(p)}
          </p>
        ))}
    </>
  );
}

export default function LegalPage({ content }: { content: PageContent }) {
  const s = uiStringsFor("en");
  return (
    <>
      <SiteHeader />
      <main id="main" className="legal-main">
        <div className="legal-wrap">
          <h1 className="page-title">{content.h1}</h1>
          <p className="page-lede">{renderCopy(content.heroText)}</p>
          {content.sections.map((sec) => (
            <section key={sec.id} id={sec.id} className="legal-sec">
              <h2 className="sec-title">{sec.title}</h2>
              <Paras text={sec.body} />
              {sec.items?.length ? (
                <Points items={sec.items.map((it) => ({ key: it.title, title: it.title, text: it.body }))} />
              ) : null}
            </section>
          ))}
          {content.faq?.length ? (
            <section id="faq" className="legal-sec">
              <h2 className="sec-title">Questions</h2>
              {content.faq.map((f) => (
                <div key={f.question} className="faq-item">
                  <h3 className="faq-q">{f.question}</h3>
                  <p className="prose">{f.answer}</p>
                </div>
              ))}
            </section>
          ) : null}
          <Closing
            id="back"
            title="Analyze a channel"
            line="Read any channel's health card on the home page."
            action={<a className="btn-primary" style={{ textDecoration: "none" }} href="/#tool">{s.pages.legalBack}</a>}
          />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

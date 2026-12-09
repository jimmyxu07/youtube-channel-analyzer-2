import { Section, Closing } from "../Layout";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import type { PageContent } from "@/lib/content";
import { renderCopy } from "../../lib/renderCopy";

type PlanItem = { title: string; body: string };
type TableRow = { cells: string[] };
type Table = { caption?: string; columns?: string[]; rows?: TableRow[] };

export default function PricingPage({ content }: { content: PageContent }) {
  const plans = content.sections.find((s) => s.id === "plans");
  const comparison = content.sections.find((s) => s.id === "comparison");
  const faqSec = content.sections.find((s) => s.id === "faq");
  const table: Table | undefined = comparison?.table as Table | undefined;

  return (
    <>
      <SiteHeader />
      <main id="main">
        <div className="container page-head">
          <h1>{content.h1}</h1>
          <p className="lede">{renderCopy(content.heroText)}</p>
        </div>

        {plans ? (
          <Section id={plans.id} title={plans.title} lead={plans.body}>
            <div className="plan-grid">
              {(plans.items ?? []).map((p: PlanItem, i: number) => (
                <div key={p.title} className={`plan-card${i === 1 ? " plan-card-featured" : ""}`}>
                  <h3 className="plan-name">{p.title}</h3>
                  <p className="plan-body">{p.body}</p>
                </div>
              ))}
            </div>
          </Section>
        ) : null}

        {comparison && table ? (
          <Section id={comparison.id} title={comparison.title} lead={comparison.body}>
            <div className="table-wrap">
              <table className="data-table">
                {table.caption ? <caption>{table.caption}</caption> : null}
                {table.columns ? (
                  <thead>
                    <tr>
                      <th scope="col">Difference</th>
                      {table.columns.map((col) => (
                        <th key={col} scope="col">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                ) : null}
                <tbody>
                  {(table.rows ?? []).map((row, ri) => (
                    <tr key={ri}>
                      {row.cells.map((cell, ci) =>
                        ci === 0 ? (
                          <th key={ci} scope="row">
                            {cell}
                          </th>
                        ) : (
                          <td key={ci}>{cell}</td>
                        ),
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        ) : null}

        {faqSec ? (
          <Section id={faqSec.id} title={faqSec.title} lead={faqSec.body}>
            <div className="faq-list">
              {(content.faq ?? []).map((q) => (
                <details key={q.question} className="faq-item">
                  <summary>{q.question}</summary>
                  <p>{q.answer}</p>
                </details>
              ))}
            </div>
          </Section>
        ) : null}

        <Closing
          id="back"
          title="Read a channel's health card"
          line="Try the analyzer free — two analyses a day, no account needed."
          action={
            <a className="btn-primary" style={{ textDecoration: "none" }} href="/#tool">
              Analyze a channel now
            </a>
          }
        />
      </main>
      <SiteFooter />
    </>
  );
}

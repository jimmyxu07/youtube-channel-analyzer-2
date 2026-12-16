"use client";

import { useState, useEffect } from "react";
import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { renderRich } from "./copy";
import type { NativeRouteProps } from "./registry";

type Cta = { label: string; href: string; primary: boolean; action?: string; product?: string };
type Item = { title: string; body: string };
type Section = {
  id: string;
  title: string;
  body: string;
  items?: Item[];
  table?: {
    caption: string;
    columns: string[];
    rows: { cells: string[] }[];
    lastCheckedAt?: string;
  };
};
type PageContent = {
  h1: string;
  heroText: string;
  ctas?: Cta[];
  sections: Section[];
  faq?: { question: string; answer: string }[];
};

// The tier prices state each plan's own amount (backend/payments.mjs):
// pro $9/mo, pro-annual $90/yr
// ($7.50/mo), studio $29/mo, studio-annual $290/yr (about $24/mo). An annual
// card shows the monthly equivalent as its big figure with the billed-yearly
// sentence beside it, so the big figure always matches what the checkout
// collects per month and the yearly charge is stated beside it.
type Tier = {
  id: string;
  name: string;
  free?: boolean;
  featured?: boolean;
  monthlyPrice: string;
  annualPrice: string;
  annualTotal: string;
  saved: string;
};

const TIERS: Tier[] = [
  {
    id: "free",
    name: "Free",
    free: true,
    monthlyPrice: "$0",
    annualPrice: "$0",
    annualTotal: "$0",
    saved: "",
  },
  {
    id: "pro",
    name: "Pro",
    featured: true,
    monthlyPrice: "$9",
    annualPrice: "$7.50",
    annualTotal: "$90",
    saved: "$18",
  },
  {
    id: "studio",
    name: "Studio",
    monthlyPrice: "$29",
    annualPrice: "$24",
    annualTotal: "$290",
    saved: "$58",
  },
];

export default function PricingPage({ content, config }: NativeRouteProps) {
  const copy = content as unknown as PageContent;
  const strings = uiStringsFor(config.language);
  const chrome = config as unknown as ChromeConfig;
  const [billing, setBilling] = useState<"monthly" | "annual">("monthly");
  // Real 7-day analysis count from the site's own metered total (never a
  // marketing number); null until the count comes back, hidden on failure.
  const [weekCount, setWeekCount] = useState<number | null>(null);
  useEffect(() => {
    fetch("/api/_site/results-week")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { count?: number } | null) => {
        if (d && typeof d.count === "number") setWeekCount(d.count);
      })
      .catch(() => {});
  }, []);
  // Sections render in the content file's own order; each block maps to its
  // position so a Studio reorder moves the page with it.
  const [plansSec, billingSec, comparison, trust] = copy.sections;
  const ctas = copy.ctas ?? [];
  const toolsCta = ctas.find((c) => !c.action);

  return (
    <SiteChrome config={chrome}>
      <section className="band hero-band pricing-hero">
        <div className="container narrow">
          <h1>{copy.h1}</h1>
          <p className="lede">{copy.heroText}</p>
        </div>
      </section>

      {plansSec ? (
        <section className="section plans-billing" id={plansSec.id}>
          <div className="container">
            <div className="pricing-head">
              <h2 className="title-md">{plansSec.title}</h2>
              <div className="billing-toggle" role="group" aria-label={strings.pricingBillingLabel}>
                <button
                  type="button"
                  className={billing === "monthly" ? "billing-btn billing-btn-on" : "billing-btn"}
                  aria-pressed={billing === "monthly"}
                  onClick={() => setBilling("monthly")}
                >
                  {strings.pricingMonthly}
                </button>
                <button
                  type="button"
                  className={billing === "annual" ? "billing-btn billing-btn-on" : "billing-btn"}
                  aria-pressed={billing === "annual"}
                  onClick={() => setBilling("annual")}
                >
                  {strings.pricingAnnual}
                  <span className="billing-badge">{strings.pricingAnnualSave}</span>
                </button>
              </div>
            </div>
            <p className="prose prose-quiet plans-lead">{renderRich(plansSec.body)}</p>
            <div className="plan-grid">
              {TIERS.map((tier, i) => {
                // Each card carries one plans item (what the plan is for) and
                // one plans-cards item (its billing sentence).
                const planItem = plansSec.items?.[i];
                const billItem = billingSec?.items?.[i];
                const price = billing === "monthly" ? tier.monthlyPrice : tier.annualPrice;
                const tagline = planItem
                  ? planItem.title.split(/[–—]/).slice(1).join("–").trim()
                  : "";
                return (
                  <article
                    className={tier.featured ? "plan-card featured" : "plan-card"}
                    key={tier.id}
                    data-plan={tier.id}
                  >
                    {tier.featured ? <p className="plan-badge">{strings.pricingRecommended}</p> : null}
                    <h3>{tier.name}</h3>
                    {tagline ? <p className="plan-tagline">{tagline}</p> : null}
                    <p className="price-row">
                      <span className="price">{price}</span>
                      {!tier.free ? <span className="per">{strings.pricingPerMonth}</span> : null}
                    </p>
                    {!tier.free && billing === "annual" ? (
                      <p className="billed-yearly">
                        {strings.pricingBilledYearly.replace("{amount}", tier.annualTotal)}
                      </p>
                    ) : null}
                    {billItem ? <p className="plan-note">{billItem.body}</p> : null}
                    {planItem ? (
                      <div className="prose prose-quiet plan-body">{renderRich(planItem.body)}</div>
                    ) : null}
                    {!tier.free ? (
                      <p className="save-line">
                        {billing === "annual"
                          ? strings.pricingSaveLine.replace("{amount}", tier.saved)
                          : strings.pricingNoSaving}
                      </p>
                    ) : null}
                    <p className="plan-actions">
                      {tier.free ? (
                        <a className="btn btn-outline" href="/">
                          {strings.pricingFreeCta}
                        </a>
                      ) : (
                        // Buying is not open yet (the payment platform's live
                        // keys are not saved), so a paid card carries no
                        // checkout control or /api/pay link; the plan stays
                        // visible as "Coming soon" until buying turns on.
                        <span className="plan-note plan-soon">Coming soon</span>
                      )}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      ) : null}

      {billingSec ? (
        <section className="section-tight" id={billingSec.id}>
          <div className="container">
            <h2 className="title-md">{billingSec.title}</h2>
            <div className="billing-strip">
              {billingSec.items?.map((item) => (
                <div key={item.title}>
                  <h3>{item.title}</h3>
                  <p className="prose prose-quiet">{renderRich(item.body)}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {comparison?.table ? (
        <section className="section-tight" id={comparison.id}>
          <div className="container">
            <h2 className="title-md">{comparison.title}</h2>
            <p className="prose">{renderRich(comparison.body)}</p>
            <div className="table-scroll cmp-hide">
              <table className="data-table">
                <caption>{comparison.table.caption}</caption>
                <thead>
                  <tr>
                    <th scope="col">
                      <span className="visually-hidden">{comparison.table.caption}</span>
                    </th>
                    {comparison.table.columns.map((col) => (
                      <th scope="col" key={col}>
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {comparison.table.rows.map((row) => (
                    <tr key={row.cells[0]}>
                      {row.cells.map((cell, ci) =>
                        ci === 0 ? (
                          <th scope="row" key={ci}>
                            {cell}
                          </th>
                        ) : (
                          <td key={ci}>{cell}</td>
                        )
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Phone: the same rows as labelled cards, so no column is
                squeezed; the table above stays for keyboards and print. */}
            <div className="cmp-cards">
              {comparison.table.rows.map((row) => (
                <div className="cmp-card" key={row.cells[0]}>
                  <h3>{row.cells[0]}</h3>
                  <dl>
                    {comparison.table!.columns.map((col, ci) => (
                      <div className="pair" key={col}>
                        <dt>{col}</dt>
                        <dd>{row.cells[ci + 1] ?? "—"}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
            {comparison.table.lastCheckedAt ? (
              <p className="fine">
                <time dateTime={comparison.table.lastCheckedAt}>{comparison.table.lastCheckedAt}</time>
              </p>
            ) : null}
          </div>
        </section>
      ) : null}

      {trust ? (
        <section className="section-tight" id={trust.id}>
          <div className="container narrow">
            <h2 className="title-md">{trust.title}</h2>
            <p className="prose">{renderRich(trust.body)}</p>
            {weekCount !== null ? (
              <p className="fine" data-results-count="7d">
                {weekCount > 0
                  ? strings.pricingResultsLine.replace("{count}", String(weekCount))
                  : strings.pricingResultsZero}
              </p>
            ) : null}
          </div>
        </section>
      ) : null}

      {copy.faq?.length ? (
        <section className="section-tight" id="faq">
          <div className="container narrow">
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

      {toolsCta ? (
        <section className="closing-band">
          <div className="inner">
            <h2>{toolsCta.label}</h2>
            <p>
              <a className="btn btn-on-dark" href={toolsCta.href}>
                {strings.chStartReady}
              </a>
            </p>
          </div>
        </section>
      ) : null}
    </SiteChrome>
  );
}

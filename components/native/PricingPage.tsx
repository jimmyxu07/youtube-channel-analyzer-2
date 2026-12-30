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

// The tier prices state each plan's own amount (backend/payments.mjs, the
// pricing contract): pro $9/mo, pro-annual $90/yr ($7.50/mo), studio $19/mo,
// studio-annual $190/yr ($15.83/mo). An annual card shows the monthly
// equivalent as its big figure with the billed-yearly sentence beside it, so
// the big figure always matches what the checkout collects per month and the
// yearly charge is stated beside it.
type Tier = {
  id: string;
  name: string;
  free?: boolean;
  featured?: boolean;
  monthlyPrice: string;
  annualPrice: string;
  annualTotal: string;
  saved: string;
  intro?: string;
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
    intro: "$3",
    monthlyPrice: "$9",
    annualPrice: "$7.50",
    annualTotal: "$90",
    saved: "$18",
  },
  {
    id: "studio",
    name: "Studio",
    monthlyPrice: "$19",
    annualPrice: "$15.83",
    annualTotal: "$190",
    saved: "$38",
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
  // Buying is open only while the payment platform's keys and this site's
  // product catalog are both bound: the Worker's /api/pay/status says so.
  // Null until the answer comes back, so the served HTML always carries the
  // checkout links; hydration only disables them when buying is not
  // connected yet (no navigation, no charge can start).
  const [payReady, setPayReady] = useState<boolean | null>(null);
  useEffect(() => {
    fetch("/api/pay/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { keysBound?: boolean; products?: Record<string, unknown> } | null) => {
        if (d) setPayReady(Boolean(d.keysBound && Object.keys(d.products ?? {}).length > 0));
      })
      .catch(() => {});
  }, []);
  // Sections render in the content file's own order; each block maps to its
  // position so a Studio reorder moves the page with it.
  const byId = new Map(copy.sections.map((s) => [s.id, s]));
  const plansSec = byId.get("plans");
  const comparison = byId.get("comparison");
  const faqSec = byId.get("faq");
  const trustSec = byId.get("trust");
  const ctas = copy.ctas ?? [];
  const toolsCta = ctas.find((c) => !c.action);

  return (
    <SiteChrome config={chrome}>
      <section className="pricing-hero">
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
            <div className="plan-grid">
              {TIERS.map((tier, i) => {
                // Each card carries one plans item (what the plan is for) and
                // one plans-cards item (its billing sentence).
                const planItem = plansSec.items?.[i];
                const price = billing === "monthly" ? tier.monthlyPrice : tier.annualPrice;
                return (
                  <article
                    className={tier.featured ? "plan-card featured" : "plan-card"}
                    key={tier.id}
                    data-plan={tier.id}
                  >
                    <h3>{tier.name}</h3>
                    {!tier.free && billing === "monthly" && tier.intro ? (
                      // The contract's headline price is the first payment:
                      // $3 big, the regular $9 struck beside it.
                      <p className="price-row">
                        <span className="price">{tier.intro}</span>
                        <span className="per">{strings.pricingFirstMonth}</span>
                        <s className="price-was">{price}</s>
                      </p>
                    ) : (
                      <p className="price-row">
                        <span className="price">{price}</span>
                        {!tier.free ? <span className="per">{strings.pricingPerMonth}</span> : null}
                      </p>
                    )}
                    {!tier.free && billing === "monthly" && tier.intro ? (
                      <p className="then-line">
                        {strings.pricingThen.replace("{price}", price).replace("{period}", strings.pricingPerMonth)}
                      </p>
                    ) : null}
                    {/* The recommendation is a caption under the price, never a
                        label above a heading or the number itself. */}
                    {tier.featured ? <p className="plan-note">{strings.pricingRecommended}</p> : null}
                    {!tier.free && billing === "annual" ? (
                      <p className="billed-yearly">
                        {strings.pricingBilledYearly.replace("{amount}", tier.annualTotal)}
                      </p>
                    ) : null}
                    {planItem ? (
                      <div className="prose prose-quiet plan-body">{renderRich(planItem.body)}</div>
                    ) : null}
                    {!tier.free && billing === "annual" ? (
                      <p className="save-line">
                        {strings.pricingSaveLine.replace("{amount}", tier.saved)}
                      </p>
                    ) : null}
                    <p className="plan-actions">
                      {tier.free ? (
                        <a className="btn btn-outline" href="/">
                          {strings.pricingFreeCta}
                        </a>
                      ) : (
                        // Both billing sets stay in the HTML; the toggle only
                        // switches which one shows. The ladder id (plan=pro-annual)
                        // charges the yearly product directly.
                        (["monthly", "annual"] as const).map((period) => {
                          const planId = period === "annual" ? `${tier.id}-annual` : tier.id;
                          const disabled = payReady === false;
                          return (
                            <a
                              key={planId}
                              className={disabled || !tier.featured ? "btn btn-outline" : "btn btn-primary"}
                              href={`/api/pay/checkout?plan=${planId}`}
                              data-shipsite-checkout
                              data-product={planId}
                              data-shipsite-cta
                              data-shipsite-moment="page"
                              data-shipsite-offer={planId}
                              data-pay-ready={disabled ? "false" : "true"}
                              hidden={billing !== period || disabled}
                              aria-disabled={disabled || undefined}
                              onClick={disabled ? (e) => e.preventDefault() : undefined}
                            >
                              {period === "annual"
                                ? tier.id === "pro"
                                  ? strings.pricingCardCtaProYearly
                                  : strings.pricingCardCtaStudioYearly
                                : tier.id === "pro"
                                  ? strings.pricingCardCtaPro
                                  : strings.pricingCardCtaStudio}
                            </a>
                          );
                        })
                      )}
                    </p>
                  </article>
                );
              })}
            </div>
            {/* Not connected yet: no buy button, one honest sentence (the
                owner's decision — a disabled pay button is still a fake one). */}
            {payReady === false ? (
              <p className="fine checkout-closed">{strings.pricingCheckoutClosed}</p>
            ) : null}
            <p className="prose prose-quiet plans-lead">{renderRich(plansSec.body)}</p>
            {/* The trust line beside the offer is the real 7-day analysis count
                from the site's own metered total — never a marketing number. */}
            {weekCount !== null ? (
              <p className="fine" data-results-count="7d">
                {weekCount > 0
                  ? strings.pricingResultsLine.replace("{count}", String(weekCount))
                  : strings.pricingResultsZero}
              </p>
            ) : null}
            {/* Every subscriber must be able to find the cancel path without
                signing in first: /api/pay/portal signs the visitor in itself
                and opens the billing portal (QA: checkout-manage-missing). */}
            <p className="fine manage-sub">
              Already on a paid plan?{" "}
              <a href="/api/pay/portal" data-shipsite-billing-portal>
                Manage subscription
              </a>{" "}
              opens the billing portal: sign in, then view invoices or cancel your plan there.
            </p>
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
                    {comparison.table.columns.map((col, i) => (
                      <th scope="col" key={col} className={i === 1 ? "pro-col" : undefined}>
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
                          <td key={ci} className={ci === 2 ? "pro-col" : undefined}>
                            {cell}
                          </td>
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
                        <dd>{row.cells[ci + 1] ?? strings.cmpEmptyCell}</dd>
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
            {comparison.items?.length ? (
              <p className="prose prose-quiet">{renderRich(comparison.items[0].body)}</p>
            ) : null}
          </div>
        </section>
      ) : null}

      {copy.faq?.length ? (
        <section className="section-tight" id={faqSec?.id ?? "faq"}>
          <div className="container narrow">
            {faqSec ? (
              <>
                <h2 className="title-md">{faqSec.title}</h2>
                <p className="prose">{renderRich(faqSec.body)}</p>
              </>
            ) : null}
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

      {trustSec ? (
        <section className="section-tight" id={trustSec.id}>
          <div className="container narrow">
            <h2 className="title-md">{trustSec.title}</h2>
            <p className="prose">{renderRich(trustSec.body)}</p>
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

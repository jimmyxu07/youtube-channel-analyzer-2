"use client";

import { useState, useEffect } from "react";
import { SiteChrome, type ChromeConfig } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { renderRich } from "./copy";
import type { NativeRouteProps } from "./registry";

type Cta = { label: string; href: string; primary: boolean };
type Section = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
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

// The tier ids and prices in the checkout links come from the pricing
// contract (backend/api.mjs PLANS): pro $9/mo or $90/yr, studio $29/mo
// or $290/yr. Both the monthly and the annual link sit in the page's HTML;
// the billing toggle only switches which set shows.
type Tier = {
  id: string;
  name: string;
  free?: boolean;
  featured?: boolean;
  monthlyPrice: string;
  annualPrice: string;
  annualNote: string;
  monthlyCheckout?: string;
  annualCheckout?: string;
  freeCta?: boolean;
};

const TIERS: Tier[] = [
  {
    id: "free",
    name: "Free",
    free: true,
    monthlyPrice: "$0",
    annualPrice: "$0",
    annualNote: "",
  },
  {
    id: "pro",
    name: "Pro",
    featured: true,
    monthlyPrice: "$9",
    annualPrice: "$7.50",
    annualNote: "$90 billed yearly — two months free",
    monthlyCheckout: "/api/pay/checkout?plan=pro&billing=monthly",
    annualCheckout: "/api/pay/checkout?plan=pro&billing=annual",
  },
  {
    id: "studio",
    name: "Studio",
    monthlyPrice: "$29",
    annualPrice: "$290",
    annualNote: "$290 billed yearly",
    monthlyCheckout: "/api/pay/checkout?plan=studio&billing=monthly",
    annualCheckout: "/api/pay/checkout?plan=studio&billing=annual",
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
  const byId = new Map(copy.sections.map((s) => [s.id, s]));
  const plans = byId.get("plans");
  const comparison = byId.get("comparison");
  const faqSection = byId.get("faq");
  const toolsCta = (copy.ctas ?? []).find((c) => c.href !== "/pricing/");

  return (
    <SiteChrome config={chrome}>
      <section className="band hero-band" id="plans">
        <div className="container narrow">
          <h1>{copy.h1}</h1>
          <p className="lede">{copy.heroText}</p>
        </div>
      </section>
      {plans ? (
        <section className="section" id="plan-tiers">
          <div className="container">
            <div className="pricing-head">
              <h2 className="title-md">{plans.title}</h2>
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
                </button>
              </div>
            </div>
            <div className="prose">{renderRich(plans.body)}</div>
            <div className="plans">
              {plans.items?.map((item, i) => {
                const tier = TIERS[i] ?? TIERS[0];
                const price = billing === "monthly" ? tier.monthlyPrice : tier.annualPrice;
                const per = tier.free
                  ? ""
                  : billing === "monthly"
                    ? strings.pricingPerMonth
                    : billing === "annual" && tier.id === "pro"
                      ? strings.pricingPerMonth
                      : strings.pricingPerYear;
                const href = billing === "monthly" ? tier.monthlyCheckout : tier.annualCheckout;
                                return (
                  <div
                    className={tier.featured ? "plan-card featured" : "plan-card"}
                    key={tier.id}
                    data-plan={tier.id}
                  >
                    {tier.featured ? <p className="plan-badge">{strings.pricingRecommended}</p> : null}
                    <h3>{tier.name}</h3>
                    <p className="plan-tagline">{item.title.split(/[–—]/).slice(1).join("–").trim()}</p>
                    <p className="price-row">
                      <span className="price">{price}</span>
                      {per ? <span className="per"> {per}</span> : null}
                    </p>
                    {billing === "annual" && tier.annualNote ? (
                      <p className="plan-note">{tier.annualNote}</p>
                    ) : null}
                    <div className="prose plan-body">{renderRich(item.body)}</div>
                    {tier.free ? (
                      <p className="plan-actions">
                        <a className="btn btn-primary" href="/">
                          {strings.pricingFreeCta}
                        </a>
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
            {/* Paid plans are said once, after the grid — not repeated per card. */}
            <p className="fine">{strings.pricingPaidSoon}</p>
            {/* Trust, beside the offer: the refund and cancel terms, and the
                real count of free analyses run here in the last 7 days. */}
            <p className="fine pricing-trust">{renderRich(strings.pricingTrustLine)}</p>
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

      {comparison?.table ? (
        <section className="section-tight" id={comparison.id}>
          <div className="container">
            <h2 className="title-md">{comparison.title}</h2>
            <p className="prose">{renderRich(comparison.body)}</p>
            <div className="table-scroll">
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
                      {row.cells.map((cell, ci) => (ci === 0 ? <th scope="row" key={ci}>{cell}</th> : <td key={ci}>{cell}</td>))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {comparison.table.lastCheckedAt ? (
              <p className="fine">
                <time dateTime={comparison.table.lastCheckedAt}>{comparison.table.lastCheckedAt}</time>
              </p>
            ) : null}
          </div>
        </section>
      ) : null}

      {faqSection && copy.faq?.length ? (
        <section className="section-tight" id={faqSection.id}>
          <div className="container narrow">
            <h2 className="title-md">{faqSection.title}</h2>
            {faqSection.body ? <div className="prose">{renderRich(faqSection.body)}</div> : null}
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

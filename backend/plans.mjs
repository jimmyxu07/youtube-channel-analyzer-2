// The pricing contract's catalog (monetization/1.3, paid_product) in one
// place: tier allowances and prices, the checkout ladder, and the Waffo
// product ids per environment (recorded in wrangler.toml as WAFFO_PRODUCT_*).
// Site copy mirrors these numbers; this file is their source.

// Anonymous visitors (no sign-in): 2 analyses a day, per the backend contract.
export const ANONYMOUS = { analysesPerDay: 2 };

export const TIERS = {
  free: {
    id: "free",
    label: "Free",
    priceMonthly: 0,
    priceYearly: 0,
    analysesPerMonth: 15,
    trackedChannels: 0, // watchlist channels
    compareLimit: 0, // side-by-side compare columns
    batchSize: 0, // batch analysis
    exportFormats: [], // CSV/PDF export is a paid entitlement
    weeklyDigest: false,
  },
  pro: {
    id: "pro",
    label: "Pro",
    priceMonthly: 9,
    priceYearly: 84,
    analysesPerMonth: 200,
    trackedChannels: 20,
    compareLimit: 3,
    batchSize: 0,
    exportFormats: ["csv", "pdf"],
    weeklyDigest: false,
    mostPopular: true,
  },
  studio: {
    id: "studio",
    label: "Studio",
    priceMonthly: 19,
    priceYearly: 190,
    analysesPerMonth: 1000,
    trackedChannels: 100,
    compareLimit: 10,
    batchSize: 25,
    exportFormats: ["csv", "pdf"],
    weeklyDigest: true,
  },
};

// Checkout ladder ids the pages link: /api/pay/checkout?plan=<ladder id>
export const LADDER = ["pro", "pro-annual", "studio", "studio-annual"];

// plan=pro&billing=annual ≡ plan=pro-annual: a -annual ladder id already
// implies the yearly period, so the pricing page's /api/pay/checkout?plan=pro-annual
// link charges the yearly product with no billing parameter at all.
// billing: monthly (default) | annual | yearly; it can upgrade but never
// downgrade a -annual id. Returns {tier, period} or null for an unknown plan.
export function resolveCheckoutTier(plan, billing) {
  const raw = String(plan ?? "").trim();
  const bill = String(billing ?? "monthly").trim();
  const period =
    raw === "pro-annual" || raw === "studio-annual" || bill === "annual" || bill === "yearly"
      ? "yearly"
      : "monthly";
  if (raw === "pro" || raw === "pro-annual") return { tier: "pro", period };
  if (raw === "studio" || raw === "studio-annual") return { tier: "studio", period };
  return null;
}

// The product the checkout charges for a tier and period, from wrangler.toml.
export function productFor(env, tier, period) {
  const key = `WAFFO_PRODUCT_${String(tier).toUpperCase()}_${period === "yearly" ? "YEARLY" : "MONTHLY"}`;
  return env[key] || null;
}

export function productCatalog(env) {
  const out = [];
  for (const tier of ["pro", "studio"]) {
    for (const period of ["monthly", "yearly"]) {
      const id = productFor(env, tier, period);
      if (id) out.push({ tier, period, id });
    }
  }
  return out;
}

// The words the site's own code writes, in every language the site serves.
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here. A component never writes a sentence inline.

const primary = {
  // chrome
  skipToContent: "Skip to content",
  openMenu: "Open menu",
  closeMenu: "Close menu",
  menu: "Menu",

  // channel-health tool
  chLabel: "Channel link, @handle or ID",
  chPlaceholder: "youtube.com/@mkbhd or UCX6OQ3DkcsbYNE6H8uQQuVA",
  chStartReady: "Analyze this channel",
  chStartWaiting: "Paste a channel to analyze",
  chStartWorking: "Analyzing…",
  chEmptyInput: "Paste a channel URL, @handle or channel ID",
  chWorkingResolve: "Finding the channel…",
  chWorkingFetch: "Reading recent uploads…",
  chWorkingCompute: "Scoring channel health…",
  chErrorTitle: "That analysis did not go through",
  chTryAgain: "Try again",
  chAnalyzeAnother: "Analyze another channel",
  chQuotaTitle: "You have used today's free analyses",
  chQuotaDetail: "Each visitor gets 2 free analyses a day. The signed-in free plan, coming soon, gives 60 analyses a month.",
  chApiKeyMissing: "The analysis service is not connected yet. Please try again later.",
  chSubscribers: "Subscribers",
  chUploads: "Uploads per week",
  chTotalViews: "Recent views (last 15)",
  chAvgViews: "Avg views per video",
  chEstimate: "Estimated earnings",
  chEstimateMonthly: "per month",
  chEstimateYearly: "per year",
  chUnofficial: "Unofficial estimate",
  chGrowthTitle: "Uploads and views, last 15 videos",
  chOutliersTitle: "Standout recent videos",
  chSimilarTitle: "Similar channels",
  chMoreFindings: "Standout videos and similar channels",
  chDataGaps: "Some figures are approximate: they come from YouTube's public feed.",
  chPerVideo: "views",
  chErrorInvalid: "Paste a channel URL, @handle or channel ID",
  chErrorNotFound: "We could not find that channel. Check the link and try again.",
  chErrorNetwork: "YouTube did not answer. Try again in a moment.",
  chHint: "Paste a channel link, handle or ID, then press Analyze.",
  chAllowanceLeft: "{left} of {limit} left this {period}",
  chUpgradeLine: "Free gives you 2 analyses a day. Get {name} — {price}/{period} for {limit} analyses a month. Paid plans are not on sale yet.",
  chSeePlans: "See plans",
  chDailyCap: "The free daily allowance is 2 analyses; the next 2 come tomorrow at 00:00 UTC. Get Pro — $9/month for 500 analyses a month when paid plans open.",
  chSignInGoogle: "Sign in with Google",
  chGrowthAlt: "Monthly views across the recent months we could read",
  chCardLabel: "Channel health card",
  chMoreOptions: "More options",
  chExampleLabel: "Try an example",
  chExampleCredit: "Example channel: Marques Brownlee (MKBHD) —",
  chDownloadLabel: "Download report (CSV)",
  chFetchedStamp: "Source: YouTube Data API · fetched {time} UTC",
  chOfferTitle: "Keep this channel's history, and take the report with you",
  chOfferBullet1: "Your channels' daily history tracked from the day you subscribe",
  chOfferBullet2: "1 shareable PDF report card per month, ready to send to brands",
  chOfferBullet3: "500 full channel analyses per month",
  chOfferWorkaround: "Your CSV download here stays free.",

  // money-calculator tool
  mcViewsLabel: "Monthly views",
  mcViewsPlaceholder: "e.g. 100000",
  mcRpmLabel: "Advertiser rates",
  mcRpmLow: "Low RPM range ($1–$3 per 1,000 views)",
  mcRpmTypical: "Typical RPM range ($3–$7 per 1,000 views)",
  mcRpmHigh: "High RPM range ($7–$15 per 1,000 views)",
  mcStartReady: "Estimate my earnings",
  mcStartWaiting: "Enter your monthly views",
  mcEmptyInput: "Enter your monthly views",
  mcUnofficial: "Unofficial estimate",
  mcPerMonth: "per month",
  mcPerYear: "per year",
  mcBasisLine: "Based on published RPM ranges of ${low}–${high} per 1,000 views.",
  mcErrorInvalid: "Enter your monthly views as a number",
  mcCardLabel: "YouTube money calculator",
  mcHomeTitle: "Estimate earnings for any view count",
  mcHomeIntro: "No channel needed: type a monthly view count, pick an advertiser rate range, and see what it earns.",
  mcHomeNote: "Full earnings breakdown on the money calculator page.",
  faqTitle: "Frequently asked questions",
  contactTitle: "Send us a message",
  contactNameLabel: "Your name (optional)",
  contactEmailLabel: "Your email (for the reply)",
  contactMessageLabel: "Your message",
  contactSend: "Send message",
  contactSending: "Sending…",
  contactStored: "Message received. We reply to the email you gave.",
  contactFailed: "The message did not go through. Please try again in a moment.",
  contactOrEmail: "Or write to us by email:",
  pricingFree: "Free",
  pricingPerMonth: "/month",
  pricingPerYear: "per year, billed yearly",
  pricingMonthly: "Monthly",
  pricingAnnual: "Annual",
  pricingRecommended: "Recommended",
  pricingSaveLine: "Two months free",
  pricingCompareTitle: "Compare plans",
  pricingMostPopular: "Most popular",
  pricingGetStarted: "Get started",
  pricingChoosePlan: "Choose",
  pricingFreeCta: "Start free",
  pricingCurrentPlan: "Your current plan",
  pricingThen: "then {price}{period}",
  pricingBillingLabel: "Billing period",
  pricingPaidSoon: "Paid plans are not on sale yet — check back soon.",
  pricingTrustLine: "Free costs nothing: no card, no account, nothing to cancel. When paid plans arrive, cancellation stays self-service and the [refund policy](/refund/) states when money comes back.",
  pricingResultsLine: "{count} free channel analyses ran here in the last 7 days — a real count, never an estimate.",
  pricingResultsZero: "The 7-day analysis counter is live and counts every completed free analysis; none has run in the window yet.",
  csClosingTitle: "Put the stats to work on a channel",
  sampleLabel: "Sample analysis — public data",
  sampleCta: "Analyze any channel free",
};

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

const translations: Record<string, Partial<UiStrings>> = {};

export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}

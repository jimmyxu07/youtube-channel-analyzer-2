// The words the site's own code writes, in every language the site serves.
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here. A component never writes a sentence inline.

const primary = {
  // chrome
  skipToContent: "Skip to content",
  openMenu: "Open menu",
  closeMenu: "Close menu",
  menu: "Menu",
  chHeaderCta: "Analyze a channel",

  // channel-health tool
  chLabel: "Channel link, @handle or ID",
  chPlaceholder: "youtube.com/@mkbhd",
  chStartReady: "Analyze this channel",
  chActionSubscribers: "Check subscribers",
  chActionAnalyze: "Analyze a channel",
  chClosingTitle: "The full card is one paste away",
  chStartWaiting: "Paste a channel to analyze",
  chStartWorking: "Analyzing…",
  chEmptyInput: "Paste a channel URL, @handle or channel ID",
  chWorkingResolve: "Finding the channel…",
  chWorkingFetch: "Reading recent uploads…",
  chWorkingCompute: "Scoring channel health…",
  chErrorTitle: "That analysis did not go through",
  chTryAgain: "Try again",
  chAnalyzeAnother: "Analyze another channel",
  chCopyCard: "Copy card",
  chCopied: "Copied",
  chQuotaTitle: "Today's free analyses are used up",
  chQuotaDetail:
    "Each visitor gets 2 free analyses a day, and the next 2 come back tomorrow at 00:00 UTC. Sign in with Google: the free plan gives 60 analyses a month.",
  chApiKeyMissing: "The analysis service is not connected yet. Please try again later.",
  chSubscribers: "Subscribers",
  chUploads: "Uploads per week",
  chTotalViews: "Total views",
  chAvgViews: "Avg views per video",
  chEstimate: "Estimated earnings",
  chEstimateMonthly: "per month",
  chEstimateYearly: "per year",
  chUnofficial: "Unofficial estimate at $2–$11 per 1,000 views.",
  chGrowthTitle: "Monthly views, recent uploads",
  chOutliersTitle: "Standout recent videos",
  chSimilarTitle: "Similar channels",
  chMoreFindings: "Standout videos and similar channels",
  chDataGaps: "Some figures are approximate: they come from YouTube's public feed.",
  chPerVideo: "views",
  chErrorInvalid: "Paste a valid channel link, @handle or channel ID.",
  chErrorNotFound: "Could not find that channel. Check the link and try again.",
  chErrorNetwork: "YouTube did not answer. Try again in a moment.",
  chHint: "Paste a channel link, handle or ID, then press Analyze.",
  chAllowanceLeft: "{left} of {limit} left this {period}",
  chUpgradeLine: "Free gives you 2 analyses a day. {name}: {price}/{period} for {limit} analyses a month.",
  chSeePlans: "See plans",
  chDailyCap: "The free daily allowance is 2 analyses; the next 2 come tomorrow at 00:00 UTC. Pro gives 200 analyses a month for $9/month.",
  chSignInGoogle: "Sign in with Google",
  chGrowthAlt: "Monthly views across the recent months we could read",
  chCardLabel: "Channel health card",
  chMoreOptions: "More options",
  chExampleLabel: "Try an example",
  chExampleCredit: "Example channel: Marques Brownlee (MKBHD),",
  chDownloadLabel: "Download report (CSV)",
  chFetchedStamp: "Source: YouTube Data API · fetched {time} UTC",
  chOfferTitle: "Keep this channel's history, and take the report with you",
  chOfferBullet1: "Your channels' daily history tracked from the day you subscribe",
  chOfferBullet2: "1 shareable PDF report card per month, ready to send to brands",
  chOfferBullet3: "200 full channel analyses per month",
  chOfferWorkaround: "Your CSV download here stays free.",
  chPaywallTitle: "Keep this card and track the channel daily",
  chPaywallBullet1: "Watchlist to track 20 channels",
  chPaywallBullet2: "PDF & CSV report card export",
  chPaywallBullet3: "200 analyses a month",
  chPaywallButton: "Get Pro ($9/month)",
  chUpgradeBenefit: "Free signed-in is 60 analyses a month. Pro is 200 a month for $9.",
  chUpgradeCta: "Get Pro",
  chUpgradeSeePricing: "See pricing",

  // money-calculator tool
  mcViewsLabel: "Monthly views",
  mcViewsPlaceholder: "500000",
  mcRpmLabel: "Advertiser rates",
  mcRpmLow: "Low RPM range ($1–$3 per 1,000 views)",
  mcRpmTypical: "Typical RPM range ($3–$7 per 1,000 views)",
  mcRpmHigh: "High RPM range ($7–$15 per 1,000 views)",
  mcStartReady: "Estimate earnings",
  mcStartWaiting: "Enter your monthly views",
  mcEmptyInput: "Enter your monthly views",
  mcUnofficial: "Unofficial earnings estimate",
  mcClosingTitle: "See what a view count earns",
  mcPerMonth: "per month",
  mcPerYear: "per year",
  mcDownloadCsv: "Download estimate (CSV)",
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
  pricingSaveLine: "Save {amount} compared to monthly",
  pricingBilledYearly: "billed {amount} yearly",
  pricingNoSaving: "No difference compared to monthly",
  pricingAnnualSave: "save 17%",
  pricingCompareTitle: "Compare plans",
  pricingMostPopular: "Most popular",
  pricingGetStarted: "Get started",
  pricingChoosePlan: "Choose",
  pricingFreeCta: "Start free",
  pricingCurrentPlan: "Your current plan",
  pricingThen: "then {price}{period}",
  pricingBillingLabel: "Billing period",
  pricingTrustLine: "Free costs nothing: no card, no account, nothing to cancel. Cancellation stays self-service and the [refund policy](/refund/) states when money comes back.",
  pricingResultsLine: "{count} free channel analyses ran here in the last 7 days: a real count, never an estimate.",
  cmpEmptyCell: "Not included",
  pricingResultsZero: "The 7-day analysis counter is live and counts every completed free analysis; none has run in the window yet.",
  pricingCardCtaPro: "Get Pro",
  pricingCardCtaStudio: "Get Studio",
  pricingCheckoutClosed:
    "Card checkout is not open yet. It opens as soon as live payments finish registering. Prices stay $9 or $90 for Pro and $19 or $190 for Studio.",
  contactFigureCaption: "Replies are written by one person: notes, not tickets.",
  contactFigureAlt: "A hand writing a note at a desk",
  contactEmailAddress: "hello@youtubechannelanalyzer.com",
  contactReplyTitle: "Replies",
  contactReplyNote:
    "Most replies go out within a couple of days, written by the person who reads the message.",
  contactCloseTitle: "Anything else we can clear up",
  csClosingTitle: "Put the stats to work on a channel",
  sampleLabel: "Sample analysis (public data)",
  sampleCta: "Analyze any channel free",

  // home composition: the closing row that returns the visitor to the tool
  homeCloseTitle: "Ready when you are",
  homeCloseProse:
    "Every number on the card comes from YouTube's public data, read fresh when you press the button.",
  howAsideTitle: "What public data covers",
  howAsideProse:
    "Every figure on a card comes from what a channel shows the world: its public subscriber and view counts, and its recent uploads. Nothing from inside the owner's dashboard appears here. When a one-off check is not enough, [compare the plans](/pricing/).",
  imageCreditPrefix: "Photo:",

  // money-calculator tool states
  mcInvalidValue: "Enter a whole number of monthly views, like 250000, then estimate again.",
  mcRpmInputLabel: "RPM (USD per 1,000 views)",
  mcRpmPlaceholder: "4",
  mcNegativeViews: "Enter a view count of 0 or more",
  mcNegativeRpm: "Enter an RPM of 0 or more",
  mcRpmUsedLine: "Based on an RPM of ${rpm} per 1,000 views.",
  mcErrorNetwork: "Couldn't reach the estimator. Check your connection and try again.",
  mcStartWorking: "Estimating…",
  mcViewsLine: "Based on {views} views a month.",
  mcClosingCta: "Estimate your earnings",
  mcTableCaption: "The RPM range at common view counts",
  mcTableColViews: "Monthly views",
  mcTableColMonth: "Month, low – high",
  mcTableColYear: "Year, low – high",
  mcLinkLabel: "Channel or video link (optional)",
  mcLinkPlaceholder: "https://www.youtube.com/@channel or a video URL",
  mcLinkHelper: "Paste a channel or video link and the estimator reads its public views for you, or leave it empty and type monthly views below.",
  mcBasisChannelLine: "Based on {views} monthly views read from {title} ({source}).",
  mcBasisVideoLine: "{views} views on “{title}” since {date}, averaged to about {monthly} views a month.",
  mcLinkNotFound: "No channel answers to that link. Check the spelling, or paste the channel ID.",
  mcLinkUnreadable: "Couldn't read public views from that link. Type your monthly views instead and estimate again.",
  mcQuotaLine: "Today's free allowance is used up, so this server-side estimate is paused. Sign in for 60 analyses a month, or come back tomorrow — typing monthly views with the RPM field still runs on your device.",
  mcSourceApi: "YouTube Data API",
  mcSourceRss: "the channel's public uploads feed",
  mcAnalyzeCta: "Run the full channel analysis",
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

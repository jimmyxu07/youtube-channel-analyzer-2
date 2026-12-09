// The site's own words for anything its code writes for a visitor: tool
// labels, states, errors, paywall lines. Pages pass uiStringsFor(language)
// to client tools as props; a client component never imports site-config.

export type UiStrings = {
  analyzer: {
    cardTitle: string;
    cardHint: string;
    fieldLabel: string;
    fieldPlaceholder: string;
    notReadyLabel: string;
    readyLabel: string;
    workingLabel: string;
    allowanceLine: string;
    stageResolving: string;
    stageDone: string;
    invalidChannel: string;
    channelNotFound: string;
    quotaLine: string;
    notConnectedNote: string;
    exampleLabel: string;
    somethingWrong: string;
    vitalLabels: {
      subscribers: string;
      totalViews: string;
      growth: string;
      engagement: string;
      cadence: string;
      avgViews: string;
    };
    cadenceUnit: string;
    similarTitle: string;
    outliersTitle: string;
    earningsLabel: string;
    unofficialTag: string;
    refineTitle: string;
    refineViews: string;
    refineViewsPlaceholder: string;
    refineRpm: string;
    refineRpmPlaceholder: string;
    limitCardTitle: string;
    limitWorkaround: string;
    freeLabel: string;
    paidLabel: string;
    unitLabel: string;
    offerTitle: string;
    offerBullets: readonly string[];
    offerButton: string;
    offerTerms: string;
  };
  pages: {
    pricingMonthly: string;
    pricingAnnual: string;
    pricingAnnualNote: string;
    pricingSaveNote: string;
    pricingFreeCta: string;
    pricingEnterMonthly: string;
    pricingEnterYearly: string;
    contactTitle: string;
    contactLead: string;
    contactEmailLabel: string;
    contactMessageLabel: string;
    contactSend: string;
    contactSending: string;
    contactOk: string;
    contactFail: string;
    contactFieldsMissing: string;
    legalBack: string;
    legalUpdated: string;
    navToggle: string;
  };
  estimator: {
    cardTitle: string;
    cardHint: string;
    viewsLabel: string;
    viewsPlaceholder: string;
    rpmLabel: string;
    rpmHint: string;
    notReadyLabel: string;
    readyLabel: string;
    missingViews: string;
    invalidViews: string;
    invalidRpm: string;
    rpmWarning: string;
    monthlyLabel: string;
    yearlyLabel: string;
    unofficialTag: string;
    privacyNote: string;
    closingTitle: string;
    closingLine: string;
    closingAction: string;
  };
};

const en: UiStrings = {
  analyzer: {
    cardTitle: "Analyze a channel",
    cardHint: "Any form works: a channel URL, a @handle or a channel ID.",
    fieldLabel: "Channel URL, @handle or ID",
    fieldPlaceholder: "youtube.com/@handle, @handle or UC…",
    notReadyLabel: "Paste a channel link",
    readyLabel: "Analyze channel",
    workingLabel: "Analyzing…",
    allowanceLine: "Free, no sign-up: 2 analyses a day.",
    stageResolving: "Reading public stats through YouTube's Data API…",
    stageDone: "Card ready",
    invalidChannel: "Paste a channel URL, @handle or ID.",
    channelNotFound: "No channel matches this identifier. Check the spelling or paste the channel ID.",
    quotaLine: "You've used today's 2 free analyses. Next reset:",
    notConnectedNote:
      "This site's YouTube Data API key is not connected yet, so some figures stay hidden until it is.",
    refineTitle: "Refine the earnings estimate (optional)",
    refineViews: "Monthly views",
    refineViewsPlaceholder: "e.g. 250000",
    refineRpm: "RPM ($ per 1,000 views)",
    refineRpmPlaceholder: "3.0",
    somethingWrong: "The analysis failed. Check the link and try again.",
    vitalLabels: {
      subscribers: "Subscribers",
      totalViews: "Total views",
      growth: "Growth, last 30 days",
      engagement: "Engagement rate",
      cadence: "Upload cadence",
      avgViews: "Avg views / video",
    },
    cadenceUnit: "days",
    similarTitle: "Similar channels",
    outliersTitle: "Videos far above the channel's average",
    earningsLabel: "Estimated earnings, this month",
    unofficialTag: "unofficial estimate",
    limitCardTitle: "Keep analyzing past today's 2 free cards",
    limitWorkaround: "Come back tomorrow for 2 more free analyses.",
    freeLabel: "Free",
    paidLabel: "Pro",
    unitLabel: "analyses / month",
    offerTitle: "You've seen what one card tells you",
    offerBullets: [
      "500 analyses a month on Pro, versus 2 a day free",
      "Track channels so their numbers accumulate day by day",
      "Everything the free card shows, on every analysis",
    ],
    offerButton: "Get Pro — $9/month",
    offerTerms: "Then $9/month. Cancel anytime.",
  },
  pages: {
    pricingMonthly: "Monthly",
    pricingAnnual: "Annual",
    pricingAnnualNote: "Billed yearly",
    pricingSaveNote: "Two months free",
    pricingFreeCta: "Start free",
    pricingEnterMonthly: "$9/month",
    pricingEnterYearly: "$90/year",
    contactTitle: "Send a message",
    contactLead: "Tell us what broke, what you expected, and the link you used — we read every message.",
    contactEmailLabel: "Your email",
    contactMessageLabel: "Message",
    contactSend: "Send message",
    contactSending: "Sending…",
    contactOk: "Your message is stored. We reply by email.",
    contactFail: "The message could not be stored. Try again in a moment.",
    contactFieldsMissing: "Add your email and a message first.",
    legalBack: "Analyze a channel now",
    legalUpdated: "Last updated",
    navToggle: "Menu",
  },
  estimator: {
    cardTitle: "Estimate YouTube earnings",
    cardHint: "Type a view count and a rate; the math runs here in your browser. Nothing is sent anywhere.",
    viewsLabel: "Monthly views",
    viewsPlaceholder: "e.g. 500000",
    rpmLabel: "RPM (USD per 1,000 views)",
    rpmHint: "Not sure? Leave it at 3 — the middle of the typical range.",
    notReadyLabel: "Enter a monthly view count",
    readyLabel: "Estimate earnings",
    missingViews: "Enter a monthly view count",
    invalidViews: "Monthly views must be a positive number.",
    invalidRpm: "RPM must be a number, for example 3 or 1.5.",
    rpmWarning: "Typical RPMs sit between 0.5 and 15 USD per 1,000 views; showing the result anyway.",
    monthlyLabel: "Per month",
    yearlyLabel: "Per year",
    unofficialTag: "unofficial estimate",
    privacyNote: "The typed views and rate are multiplied in your browser; nothing is sent anywhere.",
    closingTitle: "Run the estimate on your own channel",
    closingLine: "Type your monthly views and RPM to see what the numbers say.",
    closingAction: "Estimate earnings again",
  },
};

export function uiStringsFor(language?: string): UiStrings {
  // The site publishes in English only; other languages fall back to English.
  return en;
}

export const defaultUiStrings = en;

import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import HomePage from "./HomePage";
import ContactPage from "./ContactPage";
import CookiesPage from "./CookiesPage";
import PricingPage from "./PricingPage";
import PrivacyPage from "./PrivacyPage";
import RefundPage from "./RefundPage";
import TermsPage from "./TermsPage";
import YoutubeMoneyCalculatorPage from "./YoutubeMoneyCalculatorPage";
import YoutubeChannelStatsPage from "./YoutubeChannelStatsPage";
import HowToAnalyzeChannelPage from "./HowToAnalyzeChannelPage";
import BrandLogoPage from "./BrandLogoPage";
import YoutubeSubscriberCountPage from "./YoutubeSubscriberCountPage";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/contact/": ContactPage,
  "/cookies/": CookiesPage,
  "/pricing/": PricingPage,
  "/privacy/": PrivacyPage,
  "/refund/": RefundPage,
  "/terms/": TermsPage,
  "/youtube-money-calculator/": YoutubeMoneyCalculatorPage,
  // The analytics guide shares the stats guide's structure with no extra
  // block — its own copy links back to this page, the analysis guide and the
  // subscriber checker; this page's copy links forward to the guide.
  "/youtube-channel-stats/": YoutubeChannelStatsPage,
  "/youtube-analytics/": YoutubeChannelStatsPage,
  "/how-to-analyze-a-youtube-channel/": HowToAnalyzeChannelPage,
  // The analysis example shares the how-to guide's structure: same sections,
  // items and FAQ blocks over the example page's own approved copy.
  "/youtube-channel-analysis/": HowToAnalyzeChannelPage,
  "/youtube-subscriber-count/": YoutubeSubscriberCountPage,
  "/brand/logo-page/": BrandLogoPage,
};


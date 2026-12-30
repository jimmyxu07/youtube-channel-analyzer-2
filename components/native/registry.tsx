import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import HomePage from "./HomePage";
import BrandLogoPage from "./BrandLogoPage";
import ContactPage from "./ContactPage";
import CookiesPage from "./CookiesPage";
import HowToAnalyzeChannelPage from "./HowToAnalyzeChannelPage";
import KeywordToolYoutubePage from "./KeywordToolYoutubePage";
import LiveSubscriberCountPage from "./LiveSubscriberCountPage";
import PricingPage from "./PricingPage";
import PrivacyPage from "./PrivacyPage";
import RefundPage from "./RefundPage";
import TermsPage from "./TermsPage";
import YoutubeAnalyticsPage from "./YoutubeAnalyticsPage";
import YoutubeChannelAnalysisPage from "./YoutubeChannelAnalysisPage";
import YoutubeChannelStatsPage from "./YoutubeChannelStatsPage";
import YoutubeMoneyCalculatorPage from "./YoutubeMoneyCalculatorPage";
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
  "/brand/logo-page/": BrandLogoPage,
  "/contact/": ContactPage,
  "/cookies/": CookiesPage,
  "/how-to-analyze-a-youtube-channel/": HowToAnalyzeChannelPage,
  "/keyword-tool-youtube/": KeywordToolYoutubePage,
  "/live-subscriber-count/": LiveSubscriberCountPage,
  "/pricing/": PricingPage,
  "/privacy/": PrivacyPage,
  "/refund/": RefundPage,
  "/terms/": TermsPage,
  "/youtube-analytics/": YoutubeAnalyticsPage,
  "/youtube-channel-analysis/": YoutubeChannelAnalysisPage,
  "/youtube-channel-stats/": YoutubeChannelStatsPage,
  "/youtube-money-calculator/": YoutubeMoneyCalculatorPage,
  "/youtube-subscriber-count/": YoutubeSubscriberCountPage,
};


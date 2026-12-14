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
  "/youtube-channel-stats/": YoutubeChannelStatsPage,
  "/how-to-analyze-a-youtube-channel/": HowToAnalyzeChannelPage,
  "/youtube-subscriber-count/": YoutubeSubscriberCountPage,
  "/brand/logo-page/": BrandLogoPage,
};


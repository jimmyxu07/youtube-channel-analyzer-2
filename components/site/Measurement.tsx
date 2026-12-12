"use client";

// The site's measurement in the page: one page_view per route change, at the
// change (never on load), plus the owner's analytics tags (site-config's
// analyticsTags) once the owner has added their ids — rendered in production
// only; a preview build renders none.
//
// This site measures "aggregate" (runtimePrivacy.analytics), so page_view
// carries the entrance flag, the referrer's hostname and utm_source only —
// never a session id.

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { isPreviewDeployment, siteConfig } from "@/lib/site-config";
import { track } from "@/lib/track";

export default function Measurement() {
  const pathname = usePathname();
  const firstPage = useRef(true);

  // The owner's analytics tags (site-config's analyticsTags) are appended by
  // script elements in the head, here, on the production build only; the
  // component itself renders nothing. Each vendor loads only when its key is
  // present, and each bootstrap is ordinary code in this effect — never
  // script text.
  useEffect(() => {
    if (isPreviewDeployment()) return;
    const tags = siteConfig.analyticsTags;
    if (!tags) return;
    const added: HTMLScriptElement[] = [];
    const add = (attrs: Record<string, string>) => {
      const s = document.createElement("script");
      for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
      document.head.appendChild(s);
      added.push(s);
    };
    try {
      // GA4: gtag.js with analyticsTags.ga4.
      if (tags.ga4) {
        window.dataLayer = window.dataLayer || [];
        window.gtag = function gtag() {
          (window.dataLayer as unknown[]).push(arguments);
        };
        window.gtag("js", new Date());
        window.gtag("config", tags.ga4);
        add({
          src: `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`,
          async: "true",
        });
      }
      // Clarity: its tag with analyticsTags.clarity.
      if (tags.clarity) {
        type ClarityFn = ((action: string, ...args: unknown[]) => void) & { q?: unknown[] };
        if (!window.clarity) {
          window.clarity = function () {
            const q = ((window.clarity as ClarityFn).q = (window.clarity as ClarityFn).q || []);
            q.push(arguments);
          };
        }
        add({ src: `https://www.clarity.ms/tag/${tags.clarity}`, async: "true" });
      }
      // Google Tag Manager: the dataLayer gtm.start event, then the container loader.
      if (tags.gtm) {
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
        add({
          src: `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`,
          async: "true",
        });
      }
      // Cloudflare Web Analytics: the beacon with analyticsTags.cloudflare as its token.
      if (tags.cloudflare) {
        add({
          src: "https://static.cloudflareinsights.com/beacon.min.js",
          "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
          async: "true",
        });
      }
      // Plausible: the script from the config, tagged with its domain.
      if (tags.plausible?.src) {
        add({ src: tags.plausible.src, "data-domain": tags.plausible.domain ?? "", defer: "true" });
      }
    } catch {
      /* measurement must never break the page */
    }
    return () => {
      for (const s of added) s.remove();
    };
  }, []);

  useEffect(() => {
    try {
      const referrer = document.referrer;
      let referrerHost = "";
      let sameSiteReferrer = false;
      if (referrer) {
        try {
          const url = new URL(referrer);
          referrerHost = url.hostname;
          sameSiteReferrer = url.hostname === window.location.hostname;
        } catch {
          /* an unparseable referrer is no referrer */
        }
      }
      const utmSource = new URLSearchParams(window.location.search).get("utm_source") ?? undefined;
      const props: Record<string, string | boolean | undefined> = {};
      const navEntry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
      const isReload = navEntry?.type === "reload";
      if (firstPage.current && !isReload && (!referrer || !sameSiteReferrer)) props.entrance = true;
      if (referrer && !sameSiteReferrer) props.referrer = referrerHost;
      if (utmSource) props.utm_source = utmSource;
      firstPage.current = false;
      track("page_view", props);
    } catch {
      /* measurement must never break the page */
    }
  }, [pathname]);

  return null;
}

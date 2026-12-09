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
import Script from "next/script";
import { usePathname } from "next/navigation";
import { isPreviewDeployment, siteConfig } from "@/lib/site-config";
import { track } from "@/lib/track";

export default function Measurement() {
  const pathname = usePathname();
  const firstPage = useRef(true);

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

  if (isPreviewDeployment()) return null;
  const tags = siteConfig.analyticsTags;
  if (!tags) return null;

  return (
    <>
      {tags.cloudflare?.token ? (
        <Script
          src="https://static.cloudflareinsights.com/beacon.min.js"
          data-cf-beacon={JSON.stringify({ token: tags.cloudflare.token })}
          strategy="afterInteractive"
        />
      ) : null}
      {tags.plausible?.src ? (
        <Script src={tags.plausible.src} data-domain={tags.plausible.domain} strategy="afterInteractive" />
      ) : null}
      {tags.clarity?.id ? <Script src={`https://www.clarity.ms/tag/${tags.clarity.id}`} strategy="afterInteractive" /> : null}
      {tags.gtm?.id ? <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.gtm.id)}`} strategy="afterInteractive" /> : null}
      {tags.gtm?.id ? (
        <Script id="analytics-gtag-init" strategy="afterInteractive">
          {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${tags.gtm.id}');`}
        </Script>
      ) : null}
    </>
  );
}

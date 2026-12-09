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
  // component itself renders nothing.
  useEffect(() => {
    if (isPreviewDeployment()) return;
    const tags = siteConfig.analyticsTags;
    if (!tags) return;
    const added: HTMLScriptElement[] = [];
    const add = (attrs: Record<string, string>, inline?: string) => {
      const s = document.createElement("script");
      for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
      if (inline) s.textContent = inline;
      document.head.appendChild(s);
      added.push(s);
    };
    try {
      if (tags.cloudflare?.token)
        add({
          src: "https://static.cloudflareinsights.com/beacon.min.js",
          "data-cf-beacon": JSON.stringify({ token: tags.cloudflare.token }),
          async: "true",
        });
      if (tags.plausible?.src)
        add({ src: tags.plausible.src, "data-domain": tags.plausible.domain ?? "", defer: "true" });
      if (tags.clarity?.id)
        add({ src: `https://www.clarity.ms/tag/${tags.clarity.id}`, async: "true" });
      if (tags.gtm?.id) {
        add({ src: `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.gtm.id)}`, async: "true" });
        add(
          { id: "analytics-gtag-init" },
          `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${tags.gtm.id}');`,
        );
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

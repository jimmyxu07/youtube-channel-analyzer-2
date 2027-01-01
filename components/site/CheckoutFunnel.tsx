"use client";

import { useEffect } from "react";
import { track } from "../../lib/track";

// The checkout funnel (owner request orq_rh3bwt0g1k): every buy click reports
// checkout_open before navigation (with the plan id the button carries via
// data-product), the sign-in gate reports checkout_login_required, and a
// failed checkout reports checkout_error — so "click buy → payment page →
// paid" is visible. Runs on preview too: QA exercises checkout there.
export function CheckoutFunnel() {
  useEffect(() => {
    const planKey = "shipsite-checkout-plan";
    let signedIn: boolean | null = null;
    let lastPlan: string | undefined;
    let noticeFired = false;

    // A checkout that bounced back to /pricing/?payment=unavailable is a
    // failed checkout: report it once, with the plan stashed before navigation.
    try {
      if (new URLSearchParams(window.location.search).get("payment") === "unavailable") {
        const plan = window.sessionStorage.getItem(planKey);
        if (plan) {
          track("checkout_error", { plan_id: plan, reason: "payment_unavailable" });
          window.sessionStorage.removeItem(planKey);
        }
      }
    } catch {}

    fetch("/api/auth/me", { credentials: "same-origin", headers: { accept: "application/json" } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        signedIn = !!data?.signed_in;
      })
      .catch(() => {});

    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest("[data-shipsite-checkout]") : null;
      if (!target) return;
      let plan = target.getAttribute("data-product") ?? undefined;
      if (!plan && target instanceof HTMLAnchorElement) {
        try {
          plan = new URL(target.href, window.location.href).searchParams.get("plan") ?? undefined;
        } catch {}
      }
      lastPlan = plan;
      noticeFired = false;
      try {
        if (plan) window.sessionStorage.setItem(planKey, plan);
      } catch {}
      // One checkout_open per buy click, before the funnel navigates.
      track("checkout_open", { plan_id: plan, moment: target.getAttribute("data-shipsite-moment") ?? undefined });
      if (signedIn === false) track("checkout_login_required", { plan_id: plan });
    };

    const noticeSeen = (node: Element | null) => {
      if (!node) return;
      const notice = node.matches("[data-shipsite-checkout-notice]")
        ? node
        : node.querySelector("[data-shipsite-checkout-notice]");
      const text = notice?.textContent?.trim();
      if (notice && text && !noticeFired) {
        noticeFired = true;
        track("checkout_error", { plan_id: lastPlan, detail: text.slice(0, 140) });
      }
    };

    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof Element) noticeSeen(node);
        }
        if (record.type === "characterData") {
          noticeSeen(record.target instanceof Element ? record.target : record.target.parentElement);
        }
      }
    });

    document.addEventListener("click", onClick, true);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => {
      document.removeEventListener("click", onClick, true);
      observer.disconnect();
    };
  }, []);

  return null;
}

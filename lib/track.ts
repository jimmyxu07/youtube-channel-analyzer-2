// The site's one measurement helper. Every event the site reports goes through
// track() at the moment it happens — never on page load. The page_view route
// change fires from components/site/Measurement.tsx; task_start /
// task_complete / task_error fire from the tools; export, share, sign_in,
// checkout and purchase call sites report through the same helper when the
// site grows those controls. The measurement mode comes from
// lib/site-config.json runtimePrivacy.analytics: this site measures
// "aggregate" (anonymous), so no session id is ever sent, and mode "none"
// sends nothing at all.

import { siteConfig } from "@/lib/site-config";
import { experimentAssignments, experimentSeed, experimentVariantTag, liveTests } from "@/lib/experiments";

export type EventProps = Record<string, string | number | boolean | undefined>;

declare global {
  interface Window {
    __shipsiteEvents?: { name: string; path: string; at: string }[];
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    plausible?: (name: string, options?: unknown) => void;
    clarity?: (action: string, ...args: unknown[]) => void;
  }
}

const NAME_RE = /^[a-z][a-z0-9_]{1,39}$/;

function mode(): string {
  return siteConfig.runtimePrivacy?.analytics ?? "aggregate";
}

// props.variant: the visitor's split-test assignments, when any test is live.
let cachedVariant: string | null = null;
function variant(): string {
  if (cachedVariant !== null) return cachedVariant;
  try {
    const block = siteConfig.conversion as { experiments?: unknown } | null | undefined;
    const seed = experimentSeed(siteConfig.runtimePrivacy?.analytics);
    cachedVariant = seed && liveTests(block?.experiments).length ? experimentVariantTag(experimentAssignments(block?.experiments, seed)) : "";
  } catch {
    cachedVariant = "";
  }
  return cachedVariant;
}

// One attempt id per page load, in memory. A second start of the same task on
// this page load reports props.retry.
const attempts = new Map<string, { id: string; started: number }>();

export function taskAttempt(tool: string): { id: string; retry: boolean } {
  let attempt = attempts.get(tool);
  if (!attempt) {
    attempt = { id: "at" + Math.random().toString(16).slice(2, 14) + Math.random().toString(16).slice(2, 6), started: 0 };
    attempts.set(tool, attempt);
  }
  const retry = attempt.started > 0;
  attempt.started += 1;
  return { id: attempt.id, retry };
}

function forwardToAnalytics(name: string, path: string): void {
  try {
    const w = window as Window;
    if (typeof w.gtag === "function") w.gtag("event", name, { page_path: path });
    if (typeof w.plausible === "function") w.plausible(name, { props: { path } });
    if (typeof w.clarity === "function") {
      w.clarity("event", name);
      w.clarity("set", "funnel_step", name);
    }
  } catch {
    /* forwarding must never break the page */
  }
}

function send(name: string, path: string, props: EventProps): void {
  const w = window as Window;
  (w.__shipsiteEvents ??= []).push({ name, path, at: new Date().toISOString() });
  forwardToAnalytics(name, path);
  const body = JSON.stringify({ name, path, props, sid: "" });
  const url = "/api/_site/events";
  try {
    if (typeof navigator.sendBeacon === "function" && navigator.sendBeacon(url, new Blob([body], { type: "application/json" }))) return;
  } catch {
    /* fall through to fetch */
  }
  fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true })
    .then((res) => {
      res.body?.cancel().catch(() => {});
    })
    .catch(() => {
      /* a lost event is a lost event, not a broken page */
    });
}

export function track(name: string, props: EventProps = {}): void {
  if (typeof window === "undefined" || !NAME_RE.test(name) || mode() === "none") return;
  const all: EventProps = { ...props };
  const v = variant();
  if (v) all.variant = v;
  const path = window.location.pathname || "/";
  send(name, path, all);
}

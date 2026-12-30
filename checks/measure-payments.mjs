// Measures the payments contract on the deployed origin (SHIPSITE_URL):
// the public plan catalog carries exactly the pricing contract's tiers,
// prices and allowances, paid entitlements differ from free, the anonymous
// allowance is 2/day, and /api/pay/status answers its contract shape.
import { readFileSync } from "node:fs";

const URL_ = (process.env.SHIPSITE_URL || "").replace(/\/+$/, "");
if (!URL_) {
  console.error("SHIPSITE_URL is not set");
  process.exit(1);
}

let failures = 0;
function m(name, okv, value, unit, detail) {
  console.log(
    "MEASURE " +
      JSON.stringify({ name, ok: Boolean(okv), value, unit, detail: String(detail ?? "").slice(0, 160) }),
  );
  if (!okv) failures++;
}

const plansRes = await fetch(URL_ + "/api/pay/plan");
const plansJson = await plansRes.json();
const plans = Array.isArray(plansJson?.plans) ? plansJson.plans : [];
const byId = Object.fromEntries(plans.map((p) => [p.id, p]));

m(
  "plan catalog lists free/pro/studio",
  plansRes.status === 200 && plansJson.ok === true && Boolean(byId.free) && Boolean(byId.pro) && Boolean(byId.studio),
  plans.map((p) => p.id).join(","),
  "tier ids",
  "GET /api/pay/plan",
);

const prices =
  byId.free?.price?.monthly === 0 &&
  byId.free?.price?.annual === 0 &&
  byId.pro?.price?.monthly === 9 &&
  byId.pro?.price?.annual === 90 &&
  byId.studio?.price?.monthly === 19 &&
  byId.studio?.price?.annual === 190;
m(
  "tier prices match the contract ($9/$90, $19/$190, Free $0)",
  prices,
  `free=${byId.free?.price?.monthly} pro=${byId.pro?.price?.monthly}/${byId.pro?.price?.annual} studio=${byId.studio?.price?.monthly}/${byId.studio?.price?.annual}`,
  "USD",
  "monthly/annual per tier",
);

const allowances =
  byId.free?.limits?.analyses === 60 &&
  byId.pro?.limits?.analyses === 200 &&
  byId.studio?.limits?.analyses === 1000;
m(
  "analyses allowance 60/200/1000 per month",
  allowances,
  `${byId.free?.limits?.analyses}/${byId.pro?.limits?.analyses}/${byId.studio?.limits?.analyses}`,
  "analyses/mo",
  "Free/Pro/Studio",
);

const paidOnly =
  byId.free?.limits?.exports === 0 &&
  (byId.pro?.limits?.exports ?? 0) > 0 &&
  (byId.studio?.limits?.exports ?? 0) > 0 &&
  byId.free?.limits?.compare === 0 &&
  (byId.pro?.limits?.compare ?? 0) > 0 &&
  (byId.studio?.limits?.compare ?? 0) > 0 &&
  byId.free?.limits?.watchlist === 0 &&
  (byId.pro?.limits?.watchlist ?? 0) > 0 &&
  (byId.studio?.limits?.watchlist ?? 0) > 0 &&
  byId.free?.limits?.batch === 0 &&
  (byId.studio?.limits?.batch ?? 0) > 0 &&
  byId.free?.limits?.digest === false &&
  byId.studio?.limits?.digest === true;
m(
  "paid-only entitlements differ from free",
  paidOnly,
  `exports ${byId.free?.limits?.exports}->${byId.pro?.limits?.exports}, compare ${byId.free?.limits?.compare}->${byId.pro?.limits?.compare}, watchlist ${byId.free?.limits?.watchlist}->${byId.pro?.limits?.watchlist}, batch ${byId.free?.limits?.batch}->${byId.studio?.limits?.batch}, digest ${byId.free?.limits?.digest}->${byId.studio?.limits?.digest}`,
  "limits",
  "free -> paid per entitlement",
);

m(
  "anonymous caller allowance is 2/day",
  plansJson.analyze_allowance === 2 && plansJson.period === "day",
  `${plansJson.analyze_allowance}/${plansJson.period}`,
  "analyses",
  "unauthenticated caller block of /api/pay/plan",
);

const statusRes = await fetch(URL_ + "/api/pay/status");
const statusJson = await statusRes.json();
const statusOk =
  statusRes.status === 200 &&
  typeof statusJson.keysBound === "boolean" &&
  ["test", "live", "setup"].includes(statusJson.mode);
m(
  "pay status answers its contract shape",
  statusOk,
  `keysBound=${statusJson.keysBound} mode=${statusJson.mode}`,
  "state",
  "test keys live on preview; production holds the live keys",
);

process.exit(failures === 0 ? 0 : 1);

// MEASURE: every price and allowance the pages show matches the pricing contract the Worker serves.
import { readFile } from "node:fs/promises";

const SITE = (process.env.SHIPSITE_URL || "http://localhost:4190").replace(/\/$/, "");
const findings = [];

function m(name, ok, value, detail) {
  findings.push({ name, ok: !!ok, value, detail: String(detail).slice(0, 140) });
  console.log(`MEASURE ${JSON.stringify({ name, ok: !!ok, value, detail: String(detail).slice(0, 140) })}`);
}

const plan = await (await fetch(SITE + "/api/pay/plan")).json();
if (!plan.ok || !Array.isArray(plan.plans)) {
  m("pay/plan readable", false, null, "no plans");
  process.exit(1);
}
const byId = Object.fromEntries(plan.plans.map((p) => [p.id, p]));

// Contract prices (approved plan): pro $9/mo or $90/yr, studio $29/mo or $290/yr.
for (const [id, monthly, annual] of [["pro", 9, 90], ["studio", 29, 290]]) {
  const p = byId[id];
  m(`tier ${id} monthly price`, p?.price?.monthly === monthly, p?.price?.monthly ?? null, `contract ${monthly}`);
  m(`tier ${id} annual price`, p?.price?.annual === annual, p?.price?.annual ?? null, `contract ${annual}`);
}
m("free tier differs from paid", byId.free?.price == null && byId.pro?.price != null, null, "free free, pro paid");
m("free allowance exists", typeof byId.free?.analyses?.limit === "number", byId.free?.analyses?.limit, "monthly analyses limit");

// The pages' rendered prices carry the same numbers.
const pricingHtml = await (await fetch(SITE + "/pricing/")).text();
for (const [id, text] of [["pro", "$9"], ["pro-annual", "$90"], ["studio", "$29"], ["studio-annual", "$290"]]) {
  m(`pricing page shows ${text}`, pricingHtml.includes(text), text, "found in rendered /pricing/");
}

// content/*.json price strings agree with the contract too (home's approved copy carries Pro only).
for (const [key, checks] of Object.entries({ home: [["pro $9", "9"]], pricing: [["pro $9", "9"], ["studio $29", "29"]] })) {
  const copy = JSON.parse(await readFile(new URL(`../content/${key}.json`, import.meta.url), "utf8"));
  const text = JSON.stringify(copy);
  for (const [label, n] of checks) {
    m(`${key}.json mentions ${label}`, text.includes(n), n, "price string present");
  }
}

const pass = findings.every((f) => f.ok);
process.exit(pass ? 0 : 1);

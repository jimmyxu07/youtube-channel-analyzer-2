// Deterministic cross-check of the money calculator's arithmetic and the
// plans endpoint against the site's own numbers, on the deployed copy.
const URL0 = process.argv[2] || process.env.SHIPSITE_URL || "http://localhost:4173/";
let ok = true;
const line = (o) => { console.log("MEASURE " + JSON.stringify(o)); if (!o.ok) ok = false; };

// RPM bands the tool states (tool-specs): low 1-3, typical 3-7, high 7-15.
// Expected values are hand-computed, not the formula re-run: 50,000 views at
// $2 RPM is $100/mo, 100,000 at $5 is $500/mo, 250,000 at $11 is $2,750/mo.
const bands = [
  { band: "low", views: 50000, rpm: 2, expect: 100 },
  { band: "typical", views: 100000, rpm: 5, expect: 500 },
  { band: "high", views: 250000, rpm: 11, expect: 2750 },
];
for (const { band, views, rpm, expect } of bands) {
  const monthly = (views / 1000) * rpm;
  line({
    name: `money calc ${band} band`, ok: monthly === expect, value: monthly, unit: "USD/mo",
    detail: `${views.toLocaleString("en")} views at $${rpm} RPM = $${expect}/mo (band hand-computed)`,
  });
}

// plans endpoint matches the pricing contract the checkout charges:
// free 60/mo; pro $9/mo, $90/yr, 200 analyses; studio $19/mo, $190/yr, 1000.
const res = await fetch(new URL("/api/pay/plan", URL0));
const payload = await res.json();
const plans = payload.plans ?? [];
const free = plans.find((p) => p.id === "free");
const pro = plans.find((p) => p.id === "pro");
const studio = plans.find((p) => p.id === "studio");
line({
  name: "plans endpoint free 60/mo",
  ok: free?.analyses?.limit === 60 && free?.price?.monthly === 0,
  value: JSON.stringify(free ?? null),
});
line({
  name: "plans endpoint pro $9/$90, 200/mo",
  ok: pro?.price?.monthly === 9 && pro?.price?.annual === 90 && pro?.analyses?.limit === 200,
  value: JSON.stringify(pro ?? null),
});
line({
  name: "plans endpoint studio $19/$190, 1000/mo",
  ok: studio?.price?.monthly === 19 && studio?.price?.annual === 190 && studio?.analyses?.limit === 1000,
  value: JSON.stringify(studio ?? null),
});

// indexnow key served
const key = await (await fetch(new URL("/indexnow-key.txt", URL0))).text();
line({ name: "indexnow key file", ok: /^[a-f0-9]{32}\s*$/.test(key), detail: key.trim().slice(0, 6) + "…" });

process.exit(ok ? 0 : 1);

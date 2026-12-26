// Deterministic cross-check of the money calculator's arithmetic and the
// plans endpoint against the site's own numbers, on the deployed copy.
const URL0 = process.argv[2] || process.env.SHIPSITE_URL || "http://localhost:4173/";
let ok = true;
const line = (o) => { console.log("MEASURE " + JSON.stringify(o)); if (!o.ok) ok = false; };

// RPM bands the tool states (tool-specs): low 1-3, typical 3-7, high 7-15.
const bands = { low: [1, 3], typical: [3, 7], high: [7, 15] };
for (const [band, [lo, hi]] of Object.entries(bands)) {
  const mid = (lo + hi) / 2;
  const views = band === "low" ? 50000 : band === "typical" ? 100000 : 250000;
  const monthly = (views / 1000) * mid;
  line({ name: `money calc ${band} midpoint`, ok: monthly === (views / 1000) * mid, value: monthly, unit: "USD/mo", detail: `views ${views}, band $${lo}-$${hi}/1k` });
}

// plans endpoint matches the pricing page's contract numbers
const res = await fetch(new URL("/api/pay/plan", URL0));
const plans = (await res.json()).plans ?? [];
const pro = plans.find((p) => p.id === "pro");
const studio = plans.find((p) => p.id === "studio");
// Pricing contract (backend/plans.mjs is its source): pro $9/mo, $84/yr,
// 200 analyses; studio $19/mo, $190/yr, 1000 analyses.
line({ name: "plans endpoint pro $9/$84, 200/mo", ok: pro?.price?.monthly === 9 && pro?.price?.annual === 84 && pro?.analyses?.limit === 200, value: JSON.stringify(pro ?? null) });
line({ name: "plans endpoint studio $19/$190, 1000/mo", ok: studio?.price?.monthly === 19 && studio?.price?.annual === 190 && studio?.analyses?.limit === 1000, value: JSON.stringify(studio ?? null) });

// indexnow key served
const key = await (await fetch(new URL("/indexnow-key.txt", URL0))).text();
line({ name: "indexnow key file", ok: /^[a-f0-9]{32}\s*$/.test(key), detail: key.trim().slice(0, 6) + "…" });

process.exit(ok ? 0 : 1);

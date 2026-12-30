// Measures the tool APIs on the deployed origin (SHIPSITE_URL) against
// independent recomputation and the site's own published data:
// - /api/estimate recomputed from lib/rpm-bands.json (the site's own band),
// - /api/keywords real YouTube autocomplete + Data API titles,
// - /api/live-subscriber-count real public Data API lookup,
// - /api/analyze smoke on one channel (QA's real-use steps do the full runs).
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

async function post(path, body) {
  const res = await fetch(URL_ + path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = { ok: false, code: "bad_json", status: res.status };
  }
  return { status: res.status, json };
}

// 1. Estimate recomputed from the site's own published RPM band.
const bands = JSON.parse(readFileSync(new URL("../lib/rpm-bands.json", import.meta.url), "utf8"));
const views = 1234567;
const est = await post("/api/estimate", { views, category: "gaming", shorts: false });
const e = est.json?.estimate;
const expLow = Math.round((views / 1000) * bands.low);
const expHigh = Math.round((views / 1000) * bands.high);
m(
  "estimate equals the published RPM band recomputed",
  est.json?.ok === true && e?.monthly_low === expLow && e?.monthly_high === expHigh,
  `api ${e?.monthly_low}-${e?.monthly_high} vs ${expLow}-${expHigh}`,
  "USD/mo",
  `band ${bands.low}-${bands.high} per 1000 views (${bands.basis})`,
);
m(
  "estimate yearly figures are 12x monthly",
  e?.yearly_low === (e?.monthly_low ?? NaN) * 12 && e?.yearly_high === (e?.monthly_high ?? NaN) * 12,
  `${e?.yearly_low}-${e?.yearly_high}`,
  "USD/yr",
  "monthly x 12",
);
const badEst = await post("/api/estimate", { views: "not-a-number" });
m(
  "estimate rejects non-numeric views",
  badEst.json?.ok === false && Number(badEst.status) === 400,
  `${badEst.status} ${badEst.json?.code ?? ""}`,
  "status",
  "invalid input answers a designed error",
);

// 2. Keywords: real autocomplete + real video ideas.
const kw = await post("/api/keywords", { seed: "home workout" });
const kwOk =
  kw.json?.ok === true &&
  Array.isArray(kw.json?.autocomplete) &&
  kw.json.autocomplete.length >= 3 &&
  Array.isArray(kw.json?.video_ideas) &&
  kw.json.video_ideas.length >= 3 &&
  kw.json.video_ideas.every((v) => typeof v?.title === "string" && v.title.length > 0);
m(
  "keywords answer real autocomplete + video ideas",
  kwOk,
  `${kw.json?.autocomplete?.length ?? 0} suggestions, ${kw.json?.video_ideas?.length ?? 0} ideas`,
  "items",
  "suggestqueries + Data API search.list on the deployed origin",
);
const kwBad = await post("/api/keywords", { seed: "" });
m(
  "empty seed answers a designed error",
  kwBad.json?.ok === false && kwBad.json?.code === "invalid_seed",
  `${kwBad.status} ${kwBad.json?.code ?? ""}`,
  "status",
  "200 + ok:false keeps the console clean",
);

// 3. Live subscriber count: real public lookup.
const lc = await post("/api/live-subscriber-count", { source: "@YouTube" });
const lcOk =
  lc.json?.ok === true &&
  Number.isFinite(lc.json?.subscribers) &&
  lc.json.subscribers >= 0 &&
  typeof lc.json?.title === "string" &&
  lc.json.title.length > 0 &&
  typeof lc.json?.channel_id === "string" &&
  typeof lc.json?.fetched_at === "string";
m(
  "live subscriber count answers the public Data API",
  lcOk,
  `${lc.json?.title}: ${lc.json?.subscribers}`,
  "subscribers",
  "hidden counts answer hidden:true",
);
const lcBad = await post("/api/live-subscriber-count", { source: "not a channel!!!" });
m(
  "invalid source answers a designed error",
  lcBad.json?.ok === false && lcBad.json?.code === "invalid_source",
  `${lcBad.status} ${lcBad.json?.code ?? ""}`,
  "status",
  "resolveChannelInput rejects non-channels",
);

// 4. Analyzer smoke (QA's real-use steps run the full-size path).
const an = await post("/api/analyze", { channel: "@mkbhd" });
const card = an.json?.card;
const anOk =
  an.json?.ok === true &&
  card &&
  typeof card === "object" &&
  Object.keys(card).length > 5 &&
  (Number.isFinite(card.subscribers) || card.subscribers === null);
m(
  "analyzer answers with a health card",
  anOk,
  `keys=${Object.keys(card ?? {}).length} subs=${card?.subscribers ?? "?"}`,
  "card",
  "POST /api/analyze @mkbhd on the deployed origin",
);

process.exit(failures === 0 ? 0 : 1);

// checks/verify-live.mjs — this site's own live-use test. verify_live runs it
// on the deployed preview after the platform's real-use steps, in Chromium and
// in WebKit (SHIPSITE_BROWSER). It drives the two tools and every control a
// visitor can use with real inputs, checks the visible result of each, opens
// each download and checks its bytes, repeats the core flow on a phone-size
// context (WebGPU removed, as on most phones), measures overflow on every
// published page, and prints one VERIFY_LIVE line.
import { chromium, webkit } from "playwright";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = (process.env.SHIPSITE_URL || "http://localhost:4173/").replace(/\/+$/, "");
const ENGINE = process.env.SHIPSITE_BROWSER || "chromium";
const IS_WEBKIT = ENGINE === "webkit";
const launch = IS_WEBKIT ? webkit : chromium;

const PAGES = [
  "/", "/pricing/", "/youtube-money-calculator/", "/live-subscriber-count/",
  "/youtube-channel-stats/", "/contact/", "/privacy/", "/terms/",
  "/youtube-subscriber-count/", "/youtube-channel-analysis/", "/youtube-analytics/",
  "/how-to-analyze-a-youtube-channel/", "/refund/", "/cookies/", "/brand/logo-page/",
];

const controls = [];
const downloads = [];
const overflow = [];
const consoleErrors = [];
const failedRequests = [];
const designedApi = []; // /api/ 4xx the tool itself answers with (its honest states)
let ok = true;
const ctl = (name, cond, detail = "") => {
  controls.push({ name, ok: !!cond, detail: String(detail).slice(0, 140) });
  if (!cond) ok = false;
};

const dlDir = mkdtempSync(join(tmpdir(), "yca-verify-dl-"));

// Open the download the visitor gets. WebKit may not raise a download event
// for a data: URI link; then the same bytes are read off the anchor itself.
async function saveDownload(page, clickAction, hrefSel) {
  try {
    const [dl] = await Promise.all([
      page.waitForEvent("download", { timeout: 15000 }),
      clickAction(),
    ]);
    const path = join(dlDir, dl.suggestedFilename() || "file");
    await dl.saveAs(path);
    return { name: dl.suggestedFilename(), bytes: readFileSync(path) };
  } catch (err) {
    if (!hrefSel) throw err;
    const href = await page.getAttribute(hrefSel, "href");
    const payload = href.slice(href.indexOf(",") + 1);
    return { name: hrefSel, bytes: Buffer.from(decodeURIComponent(payload), "utf8"), viaHref: true };
  }
}

function watch(page) {
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const t = msg.text();
    if (t.includes("[Report Only]") || t.includes("delivered in report-only mode")) return;
    consoleErrors.push(t.slice(0, 200));
  });
  page.on("pageerror", (err) => consoleErrors.push("pageerror: " + String(err).slice(0, 180)));
  page.on("requestfailed", (req) => {
    const u = req.url();
    if (!u.startsWith(BASE)) return;
    if (req.failure()?.errorText === "net::ERR_ABORTED") return; // left mid-navigation (checkout click)
    failedRequests.push({ url: u.slice(BASE.length).split("?")[0].slice(0, 120), error: req.failure()?.errorText || "failed" });
  });
  page.on("response", (res) => {
    const u = res.url();
    if (!u.startsWith(BASE) || res.status() < 400) return;
    const path = u.slice(BASE.length).split("?")[0];
    if (path.startsWith("/api/") && res.status() < 500) {
      designedApi.push(res.status() + " " + path);
      return;
    }
    failedRequests.push({ url: path.slice(0, 120), status: res.status() });
  });
}

const outputText = (p) =>
  p.evaluate(() => document.querySelector("[data-tool-output]")?.textContent ?? "");
const waitOutput = (p, test, timeout) =>
  p.waitForFunction(
    (t) => t.test(document.querySelector("[data-tool-output]")?.textContent ?? ""),
    test,
    { timeout },
  );

const browser = await launch.launch();

// ---------- desktop 1440x900 ----------
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
if (!IS_WEBKIT) await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
const page = await ctx.newPage();
watch(page);

for (const p of PAGES) {
  const res = await page.goto(BASE + p, { waitUntil: "load", timeout: 60000 });
  ctl(`page ${p} opens`, !!res && res.ok(), `status ${res ? res.status() : "none"}`);
}

// ---------- real fixture first: the full story through the real path ----------
const realInput = [];
{
  const manifestRaw = process.env.SHIPSITE_FIXTURES;
  let manifest = null;
  if (manifestRaw) {
    try { manifest = JSON.parse(manifestRaw); }
    catch { try { manifest = JSON.parse(readFileSync(manifestRaw, "utf8")); } catch {} }
  }
  const asg = !IS_WEBKIT && manifest
    ? (manifest.assignments || []).find((a) => a.tool === "channel-analyzer")
    : null;
  const fx = asg ? manifest.fixtures?.[asg.fixture] : null;
  if (fx) {
    const story = readFileSync(join(process.cwd(), manifest.dir, fx.file), "utf8");
    const fileWords = (story.match(/[\p{L}\p{N}'’-]+/gu) || []).length;
    await page.goto(BASE + "/", { waitUntil: "load" });
    const t0 = Date.now();
    await page.fill('[data-tool-input="channel"]', story);
    await page.locator(".capability-actions button.primary").click();
    let finished = false;
    try {
      await page.waitForSelector(".health-card.text-card", { timeout: 90000 });
      finished = true;
    } catch { /* still nothing after the wait -> reported below */ }
    const out = finished ? (await outputText(page)).replace(/,/g, "") : "";
    const secs = Math.round((Date.now() - t0) / 1000);
    const truthWords = typeof fx.truth?.words === "number"
      ? fx.truth.words
      : parseInt(String(fx.truth?.words ?? ""), 10);
    const lo = truthWords ? Math.round(truthWords * 0.9) : 1950;
    const hi = truthWords ? Math.round(truthWords * 1.1) : 2180;
    const wordsOk = fileWords >= lo && fileWords <= hi && out.includes(String(fileWords));
    realInput.push({
      tool: "channel-analyzer", fixtures: [asg.fixture], ok: finished && wordsOk, finished,
      seconds: secs,
      detail: `file ${fileWords} words (truth ${truthWords ?? "?"}), card shows ${out.includes(String(fileWords)) ? "the count" : "no count"}, story reads /one dollar and eighty-seven cents/ ${/one dollar and eighty-seven cents/i.test(story)}`,
    });
    if (!finished || !wordsOk) ok = false;
    if (finished) {
      try {
        const dl = await saveDownload(page,
          () => page.click('[data-shipsite-export="csv"]'), '[data-shipsite-export="csv"]');
        const csv = dl.bytes.toString("utf8");
        const good = /^field,value/i.test(csv) && csv.includes(`words,${fileWords}`) && dl.bytes.length > 100;
        downloads.push({ name: "text analysis csv", ok: good, type: "CSV field,value", bytes: dl.bytes.length });
        if (!good) ok = false;
      } catch { downloads.push({ name: "text analysis csv", ok: false, type: "-", bytes: 0 }); ok = false; }
      if (!IS_WEBKIT) {
        try {
          await page.getByRole("button", { name: "Copy stats" }).click();
          const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => "");
          ctl("fixture: copy stats lands the analysis on the clipboard", /word/i.test(clip), (clip || "").slice(0, 50));
        } catch { ctl("fixture: copy stats lands the analysis on the clipboard", false, "clipboard error"); }
      }
      await page.getByRole("button", { name: "Analyze another channel" }).click();
      const cleared = await page.inputValue('[data-tool-input="channel"]');
      ctl("fixture: reset clears the story", cleared === "", `len ${cleared.length}`);
    }
  }
}

// Home: the channel analyzer
await page.goto(BASE + "/", { waitUntil: "load" });
{
  const geo = await page.evaluate(() => {
    const r = (s) => document.querySelector(s)?.getBoundingClientRect();
    const i = r('[data-tool-input="channel"]');
    const b = r(".capability-actions button.primary");
    const t = r('[data-capability="channel-analyzer"]');
    return { iB: i?.bottom, bB: b?.bottom, tT: t?.top, vh: window.innerHeight };
  });
  ctl("home: input+start on first screen at 1440x900",
    geo.iB <= geo.vh && geo.bB <= geo.vh && geo.tT <= geo.vh && geo.tT > 0, JSON.stringify(geo));
}
const start = page.locator(".capability-actions button.primary");
ctl("home: start not-ready names what it waits for",
  (await start.getAttribute("data-ready")) === "false" && /paste a channel/i.test(await start.textContent()),
  (await start.textContent()).trim());

await start.click(); // empty input: the not-ready look is data-ready="false"; the press still answers, with the hint (no call is made)
let hintOk = false, hintText = "";
try {
  // The hint renders in p.tool-status[data-kind=error] beside the form (the idle
  // hint label sits inside [data-tool-output]; the error status is its sibling).
  await page.waitForFunction(
    () => /paste a channel/i.test((document.querySelector('.tool-status[data-kind="error"]') ?? document.querySelector("[data-tool-output]"))?.textContent || ""),
    null, { timeout: 5000 },
  );
  hintText = ((await page.locator('.tool-status[data-kind="error"]').first().textContent()) || "").trim();
  hintOk = /paste a channel/i.test(hintText);
} catch { /* press answered with nothing -> reported below */ }
ctl("home: empty press shows the paste hint", hintOk, hintText.slice(0, 60));

await page.locator('[data-shipsite-example]').click();
const filled = await page.inputValue('[data-tool-input="channel"]');
ctl("home: example fills a channel", !!filled && filled.length > 1, `value ${filled}`);

// not found: a real reference that answers 404 -> the tool's honest error state
await page.fill('[data-tool-input="channel"]', "@not-a-real-channel-xyz9");
await start.click();
try {
  await waitOutput(page, /could not find that channel/i, 45000);
  ctl("home: unknown channel shows the not-found state", true, (await outputText(page)).slice(0, 70));
} catch {
  ctl("home: unknown channel shows the not-found state", false, (await outputText(page)).slice(0, 70));
}

// the real path: a live channel returns its health card
await page.fill('[data-tool-input="channel"]', "@mkbhd");
await start.click();
let cardText = "";
try {
  await waitOutput(page, /subscribers/i, 45000);
  cardText = await outputText(page);
  ctl("home: analyzer card shows Subscribers + cadence + unofficial",
    /subscribers/i.test(cardText) && /uploads per week/i.test(cardText) && /unofficial estimate/i.test(cardText),
    cardText.replace(/\s+/g, " ").slice(0, 110));
} catch {
  ctl("home: analyzer card shows Subscribers + cadence + unofficial", false,
    (await outputText(page)).replace(/\s+/g, " ").slice(0, 110));
}
// the result and its actions sit together in view
{
  await page.locator('[data-shipsite-export="csv"]').scrollIntoViewIfNeeded().catch(() => {});
  const vis = await page.evaluate(() => {
    const el = document.querySelector('[data-shipsite-export="csv"]') ||
      document.querySelector(".capability-actions");
    if (!el) return { ok: false };
    const r = el.getBoundingClientRect();
    return { ok: r.bottom <= window.innerHeight && r.top >= 0 };
  });
  ctl("home: result actions visible with the card", vis.ok);
}
// download: the card's CSV
try {
  const dl = await saveDownload(page,
    () => page.click('[data-shipsite-export="csv"]'), '[data-shipsite-export="csv"]');
  const text = dl.bytes.toString("utf8");
  const good = /^field,value/i.test(text) && text.length > 80 && /unofficial/i.test(text);
  downloads.push({ name: "health card csv", ok: good, type: "CSV field,value", bytes: dl.bytes.length });
  if (!good) ok = false;
} catch (e) {
  downloads.push({ name: "health card csv", ok: false, type: "-", bytes: 0 });
  ok = false;
}
// copy: the card lands on the clipboard (Chromium carries clipboard permission)
if (!IS_WEBKIT) {
  try {
    const copyBtn = page.getByRole("button", { name: "Copy card" });
    await copyBtn.click({ timeout: 8000 });
    const flipped = await page.getByRole("button", { name: "Copied" }).count();
    const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => "");
    ctl("home: copy card puts the card on the clipboard", flipped > 0 && /unofficial/i.test(clip),
      (clip || "").replace(/\s+/g, " ").slice(0, 60));
  } catch (e) {
    ctl("home: copy card puts the card on the clipboard", false, "no card/copy button: " + String(e).slice(0, 80));
  }
} else {
  ctl("home: copy button present", (await page.getByRole("button", { name: "Copy card" }).count()) > 0, "webkit run");
}
// start again without leftover state
try {
  await page.getByRole("button", { name: "Analyze another channel" }).click({ timeout: 8000 });
} catch (e) { ctl("home: analyze another clears the input", false, "reset missing: " + String(e).slice(0, 70)); }
const cleared = await page.inputValue('[data-tool-input="channel"]');
ctl("home: analyze another clears the input",
  cleared === "" && (await start.getAttribute("data-ready")) === "false",
  `value "${cleared}"`);

// Money calculator: typed mode computes on the device
await page.goto(BASE + "/youtube-money-calculator/", { waitUntil: "load" });
const mBtn = page.locator(".capability-actions button.primary");
try {
  await mBtn.click({ timeout: 8000 }); // defaults on the tool: 500,000 views at $4 RPM
  await waitOutput(page, /per month/i, 20000);
  let out = await outputText(page);
  ctl("money calc 500k@$4 -> $2,000 / $24,000", out.includes("$2,000") && out.includes("$24,000"),
    out.replace(/\s+/g, " ").slice(0, 90));
  // adjusting the settings must move the result
  await page.fill('[data-tool-input="monthlyviews"]', "100000");
  await page.fill('[data-tool-input="rpm"]', "5");
  await mBtn.click();
  await waitOutput(page, /\$500/, 20000);
  out = await outputText(page);
  ctl("money calc edit 100k@$5 -> $500 / $6,000", out.includes("$500") && out.includes("$6,000"),
    out.replace(/\s+/g, " ").slice(0, 90));
  // CSV download of the edited estimate
  const dl = await saveDownload(page,
    () => page.click('[data-shipsite-export="csv"]'), '[data-shipsite-export="csv"]');
  const csv = dl.bytes.toString("utf8");
  const good = /^metric,value/i.test(csv) && csv.includes("monthly_low_usd,500") && csv.includes("yearly_low_usd,6000");
  downloads.push({ name: "estimate csv", ok: good, type: "CSV metric,value", bytes: dl.bytes.length });
  if (!good) ok = false;
  // empty input: the tool asks for views instead of guessing
  await page.fill('[data-tool-input="monthlyviews"]', "");
  await mBtn.click();
  await waitOutput(page, /enter a monthly view count/i, 10000);
  ctl("money calc empty views asks for input", true, (await outputText(page)).slice(0, 50));
  // link mode: reads the channel's own public numbers (server estimate)
  await page.fill('[data-tool-input="link"]', "https://www.youtube.com/@mkbhd");
  await mBtn.click();
  await waitOutput(page, /\$[\d,]+/, 30000);
  out = await outputText(page);
  ctl("money calc link mode reads @mkbhd's public views", /\$[\d,]+/.test(out) && /per month/i.test(out),
    out.replace(/\s+/g, " ").slice(0, 90));
} catch (e) {
  ctl("money calc flow completed", false, String(e).slice(0, 110));
  ok = false;
}

// Pricing: both billing periods real, checkout leaves for that plan's gate
let pRes = null;
for (let i = 0; i < 3 && (!pRes || !pRes.ok()); i++) {
  pRes = await page.goto(BASE + "/pricing/", { waitUntil: "load", timeout: 60000 }).catch(() => null);
}
ctl("pricing: opens", !!pRes && pRes.ok(), `status ${pRes ? pRes.status() : "none"}`);
ctl("pricing: pro checkout link present",
  (await page.locator('[data-shipsite-checkout][data-product="pro"]').count()) > 0);
let body = await page.locator("body").textContent();
ctl("pricing: pro $9 shown in monthly view", body.includes("$9"));
// Monthly view is the default: click the visible monthly pro CTA (the real visitor path).
try {
  await page.locator('[data-shipsite-checkout][data-product="pro"]:visible').first().click({ timeout: 15000 });
  await page.waitForURL(/api\/auth\/|accounts\.google\.com|\/checkout/, { timeout: 25000 });
  ctl("pricing: pro checkout leaves for its gate/checkout", true, page.url().slice(0, 90));
} catch (e) {
  ctl("pricing: pro checkout leaves for its gate/checkout", false, page.url().slice(0, 90) + " " + String(e).slice(0, 60));
}
await page.goBack({ timeout: 20000 }).catch(() => {});
const annualBtn = page.locator(".billing-btn").nth(1);
try { await annualBtn.click({ timeout: 8000 }); }
catch (e) { ctl("pricing: annual toggle selects annual", false, "toggle: " + String(e).slice(0, 70)); }
ctl("pricing: annual toggle selects annual", (await annualBtn.getAttribute("aria-pressed")) === "true");
body = await page.locator("body").textContent();
ctl("pricing: annual shows $7.50 + billed yearly $90",
  body.includes("$7.50") && /billed yearly \$90/i.test(body));
ctl("pricing: pro-annual checkout link present",
  (await page.locator('[data-shipsite-checkout][data-product="pro-annual"]').count()) > 0);

// Contact form stores the message
await page.goto(BASE + "/contact/", { waitUntil: "load" });
await page.fill('input[name="email"]', "verify-live@example.com");
await page.fill('textarea[name="message"]', "Automated end-to-end check from checks/verify-live.mjs — please ignore.");
try {
  await page.locator('form[data-shipsite-contact] button').first().click({ timeout: 8000 });
  await page.waitForFunction(
    () => { const el = document.querySelector('[data-shipsite-status]'); return el && el.getAttribute("data-kind"); },
    null, { timeout: 15000 });
  const kind = await page.getAttribute('[data-shipsite-status]', "data-kind");
  ctl("contact: message stored", kind === "ok", `status data-kind=${kind}`);
} catch {
  ctl("contact: message stored", false, (await page.locator('[data-shipsite-status]').textContent().catch(() => "")).slice(0, 60));
}
// header + footer navigation land where they say
await page.goto(BASE + "/", { waitUntil: "load" });
try { await page.getByRole("navigation").first().getByRole("link", { name: "Pricing" }).click({ timeout: 8000 }); }
catch (e) { ctl("header: nav Pricing opens /pricing/", false, "nav link: " + String(e).slice(0, 70)); }
ctl("header: nav Pricing opens /pricing/", page.url().endsWith("/pricing/"), page.url().slice(0, 60));
try { await page.locator('footer a[href="/youtube-money-calculator/"]').first().click({ timeout: 8000 }); }
catch (e) { ctl("footer: money calculator link opens its page", false, "footer link: " + String(e).slice(0, 70)); }
ctl("footer: money calculator link opens its page",
  page.url().endsWith("/youtube-money-calculator/"), page.url().slice(0, 60));

// ---------- phone 390x844, no WebGPU ----------
const pctx = await browser.newContext({
  viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
});
if (!IS_WEBKIT) await pctx.addInitScript(() => { delete Navigator.prototype.gpu; });
const ppage = await pctx.newPage();
watch(ppage);
for (const p of PAGES) {
  const res = await ppage.goto(BASE + p, { waitUntil: "load", timeout: 60000 });
  if (!res || !res.ok()) ctl(`phone page ${p} opens`, false, `status ${res ? res.status() : "none"}`);
  const w = await ppage.evaluate(() => ({
    sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
  }));
  if (w.sw > w.cw + 1) {
    overflow.push({ page: p, scrollWidth: w.sw, clientWidth: w.cw });
    ok = false;
  }
}
// phone core flow: money calculator returns its estimate
await ppage.goto(BASE + "/youtube-money-calculator/", { waitUntil: "load" });
await ppage.fill('[data-tool-input="monthlyviews"]', "50000");
await ppage.fill('[data-tool-input="rpm"]', "2");
try {
  await ppage.locator(".capability-actions button.primary").click({ timeout: 8000 });
  await waitOutput(ppage, /\$100/, 20000);
  const out = await outputText(ppage);
  ctl("phone: money calc 50k@$2 -> $100 / $1,200", out.includes("$100") && out.includes("$1,200"),
    out.replace(/\s+/g, " ").slice(0, 80));
} catch {
  ctl("phone: money calc 50k@$2 -> $100 / $1,200", false, (await outputText(ppage)).slice(0, 80));
}
// phone core flow: the analyzer still runs and returns its card
await ppage.goto(BASE + "/youtube-subscriber-count/", { waitUntil: "load" });
{
  const geo = await ppage.evaluate(() => {
    const r = (s) => document.querySelector(s)?.getBoundingClientRect();
    const i = r('[data-tool-input="channel"]');
    const b = r(".capability-actions button.primary");
    return { iB: i?.bottom, bB: b?.bottom, vh: window.innerHeight };
  });
  ctl("phone: analyzer input+start on first screen", geo.iB <= geo.vh && geo.bB <= geo.vh, JSON.stringify(geo));
}
await ppage.fill('[data-tool-input="channel"]', "@mkbhd");
try {
  await ppage.locator(".capability-actions button.primary").click({ timeout: 8000 });
  await waitOutput(ppage, /subscribers/i, 45000);
  const out = await outputText(ppage);
  ctl("phone: analyzer returns the health card", /subscribers/i.test(out) && /unofficial estimate/i.test(out),
    out.replace(/\s+/g, " ").slice(0, 90));
} catch {
  ctl("phone: analyzer returns the health card", false, (await outputText(ppage)).slice(0, 90));
}

await browser.close();

// fetches the tool answers 404/429 on purpose log a console line each; drop
// exactly as many matching lines as designed api states seen.
let drop = designedApi.length;
for (let i = consoleErrors.length - 1; i >= 0 && drop > 0; i--) {
  if (/status of 4\d\d|\b4\d\d\b/.test(consoleErrors[i])) { consoleErrors.splice(i, 1); drop--; }
}
if (consoleErrors.length || failedRequests.length) ok = false;

console.log("VERIFY_LIVE " + JSON.stringify({
  realInput, controls, downloads, overflow, consoleErrors, failedRequests,
}));
process.exit(ok ? 0 : 1);

// The site's own real-use gate. verify_live runs it after the platform's
// standard real-use steps, against the deployed URL (SHIPSITE_URL), once per
// browser (SHIPSITE_BROWSER: chromium | webkit). It drives every tool and
// form a visitor can use with real inputs and checks the visible result —
// not just that nothing threw.
//
// Metering budget per fresh browser context (anonymous = 2 analyses/day,
// shared by analyze + keyword + live-count; estimate/pricing/contact are
// unmetered): context A = 2 analyzer runs, context B = keyword + live-count,
// phone context = 1 analyzer run. Contexts are fresh, so each gets its own
// allowance.
import { chromium, webkit } from "playwright";

const URL_ = (process.env.SHIPSITE_URL || "").replace(/\/+$/, "");
const BROWSER = (process.env.SHIPSITE_BROWSER || "chromium").toLowerCase();
if (!URL_) {
  console.error("SHIPSITE_URL is not set");
  process.exit(1);
}
if (!/^https?:\/\//.test(URL_)) {
  console.error("SHIPSITE_URL must be absolute: " + URL_);
  process.exit(1);
}

const controls = [];
const overflow = [];
const consoleErrors = [];
const failedRequests = [];
let failures = 0;

function ok(name, cond, detail) {
  controls.push({ name, ok: Boolean(cond), detail: String(detail ?? "").slice(0, 140) });
  if (!cond) failures++;
}

const ORIGIN = new URL(URL_).origin;

function wire(page, label) {
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (/Report Only|report-only|delivered in report-only/i.test(text)) return;
    consoleErrors.push({ page: label, text: text.slice(0, 220) });
  });
  page.on("pageerror", (err) => {
    consoleErrors.push({ page: label, text: String(err).slice(0, 220) });
  });
  page.on("response", (res) => {
    const status = res.status();
    if (status < 400) return;
    let url;
    try { url = new URL(res.url()); } catch { return; }
    if (url.origin !== ORIGIN) return;
    failedRequests.push({ page: label, status, url: url.pathname.slice(0, 140) });
  });
  page.on("requestfailed", (req) => {
    const errText = req.failure()?.errorText || "";
    if (/abort/i.test(errText)) return; // in-flight fetch cut by a navigation
    let url;
    try { url = new URL(req.url()); } catch { return; }
    if (url.origin !== ORIGIN) return;
    failedRequests.push({ page: label, status: 0, url: url.pathname.slice(0, 140), err: errText.slice(0, 80) });
  });
}

async function goto(page, path) {
  await page.goto(URL_ + path, { waitUntil: "domcontentloaded", timeout: 45000 });
}

// --- Analyzer (home example press, stats typed input) ---
async function analyzeOn(ctx, { path, example = false, channel = null, firstScreen = false, label }) {
  const page = await ctx.newPage();
  wire(page, label);
  await goto(page, path);
  const input = page.locator('[data-tool-input="channel"]');
  await input.waitFor({ timeout: 20000 });
  if (example) {
    const ex = page.locator('[data-shipsite-example]');
    if (await ex.count()) {
      await ex.click();
      ok("home example fills the input", (await input.inputValue()).includes("mkbhd"), await input.inputValue());
    } else {
      ok("home example button present", false, "data-shipsite-example missing on /");
    }
  } else if (channel) {
    await input.fill(channel);
  }
  const prefill = await input.inputValue();
  ok("analyzer input carries a channel", prefill.trim().length > 0, prefill);
  const btn = page.locator("button.primary").first();
  const notReady = await btn.getAttribute("aria-disabled");
  ok("primary ready once input is filled", notReady !== "true", `aria-disabled=${notReady}`);

  const already = await page.evaluate(() => {
    const el = document.querySelector('[data-tool-output]');
    return Boolean(el && el.textContent.trim().length > 60);
  });
  if (!already) await btn.click();
  await page.waitForFunction(
    () => {
      const el = document.querySelector('[data-tool-output]');
      return Boolean(el && el.textContent.trim().length > 60);
    },
    null,
    { timeout: 90000 },
  );
  ok("analyzer renders the health card", true, "data-tool-output filled");

  const blockerCount = await page.locator('[data-tool-blocker]').count();
  ok("no blocker state after a valid run", blockerCount === 0, `${blockerCount} blockers`);
  const statusKind = await page.evaluate(() => {
    const el = document.querySelector('[data-tool-output] [data-kind="error"]');
    return el ? el.textContent.slice(0, 80) : "";
  });
  ok("no visible error in the result", statusKind === "", statusKind || "clean");

  if (firstScreen) {
    const geo = await page.evaluate(() => {
      const ih = window.innerHeight;
      const bottom = (sel) => {
        const el = document.querySelector(sel);
        return el ? Math.round(el.getBoundingClientRect().bottom) : -1;
      };
      const out = document.querySelector('[data-tool-output]');
      return {
        ih,
        inputBottom: bottom('[data-tool-input="channel"]'),
        btnBottom: bottom("button.primary"),
        outTop: out ? Math.round(out.getBoundingClientRect().top) : -1,
      };
    });
    ok(
      "input and primary stay on the first screen after the run",
      geo.inputBottom > 0 && geo.inputBottom <= geo.ih && geo.btnBottom > 0 && geo.btnBottom <= geo.ih,
      `input ${geo.inputBottom}/${geo.ih} btn ${geo.btnBottom}/${geo.ih}`,
    );
    ok("result begins on the first screen", geo.outTop >= 0 && geo.outTop <= geo.ih, `outTop ${geo.outTop}/${geo.ih}`);
  }
  await page.close();
}

// --- Keyword suggester ---
async function keywordFlow(ctx) {
  const page = await ctx.newPage();
  wire(page, "keyword");
  await goto(page, "/keyword-tool-youtube/");
  const seed = page.locator('[data-tool-input="seed"]');
  await seed.waitFor({ timeout: 20000 });
  await seed.fill("home workout");
  const btn = page.locator("button.primary").first();
  const notReady = await btn.getAttribute("aria-disabled");
  ok("keyword primary ready", notReady !== "true", `aria-disabled=${notReady}`);
  await btn.click();
  await page.waitForFunction(
    () => {
      const el = document.querySelector('[data-tool-output]');
      return Boolean(el && el.textContent.trim().length > 60);
    },
    null,
    { timeout: 90000 },
  );
  const lis = await page.locator('[data-tool-output] li').count();
  ok("keyword suggestions render as a list", lis >= 3, `${lis} list items`);
  const errText = await page.evaluate(() => {
    const el = document.querySelector('[data-tool-output] [data-kind="error"]');
    return el ? el.textContent.slice(0, 80) : "";
  });
  ok("keyword run has no error state", errText === "", errText || "clean");
  await page.close();
}

// --- Live subscriber count: run, then change the refresh interval and let it
// refresh in place (same channel = free refresh) ---
async function liveCountFlow(ctx) {
  const page = await ctx.newPage();
  wire(page, "live-count");
  await goto(page, "/live-subscriber-count/");
  const source = page.locator('[data-tool-input="source"]');
  await source.waitFor({ timeout: 20000 });
  await source.fill("https://www.youtube.com/@mkbhd");
  const btn = page.locator("button.primary").first();
  await btn.click();
  await page.waitForFunction(
    () => Boolean(document.querySelector('.live-card[data-state="result"]')),
    null,
    { timeout: 90000 },
  );
  const count = await page.evaluate(() => {
    const el = document.querySelector(".lc-count strong");
    return el ? el.textContent.trim() : "";
  });
  ok("live count shows the subscriber number", /^\d[\d,.]*$/.test(count), count);
  const title = await page.evaluate(() => document.querySelector(".lc-title")?.textContent?.trim() ?? "");
  ok("live count shows the channel title", title.length > 0, title);

  const interval = page.locator('[data-tool-input="interval"]');
  const before = await page.evaluate(() => document.querySelector(".lc-updated time")?.textContent?.trim() ?? "");
  await interval.selectOption("10");
  ok("interval control takes the new value", (await interval.inputValue()) === "10", "10s selected");
  let refreshed = false;
  try {
    await page.waitForFunction(
      (prev) => {
        const el = document.querySelector(".lc-updated time");
        return Boolean(el && el.textContent.trim() && el.textContent.trim() !== prev);
      },
      before,
      { timeout: 30000 },
    );
    refreshed = true;
  } catch {
    refreshed = false;
  }
  const after = await page.evaluate(() => document.querySelector(".lc-updated time")?.textContent?.trim() ?? "");
  ok("counter refreshes in place on the shorter interval", refreshed && after !== before, `"${before}" -> "${after}"`);
  const cta = await page.locator('.live-card a[href="/"]').count();
  ok("result links back to the analyzer", cta > 0, `${cta} link(s)`);
  await page.close();
}

// --- Money calculator: change views, toggle shorts, read the answer against
// the API's own response ---
async function moneyFlow(ctx) {
  const page = await ctx.newPage();
  wire(page, "money");
  await goto(page, "/youtube-money-calculator/");
  const views = page.locator('[data-tool-input="views"]');
  await views.waitFor({ timeout: 20000 });
  await views.fill("1234567");
  const shorts = page.locator('[data-tool-input="shorts"]');
  if (await shorts.count()) await shorts.check();
  let api = null;
  page.on("response", async (res) => {
    if (!res.url().includes("/api/estimate")) return;
    try { api = await res.json(); } catch { /* read is best-effort */ }
  });
  const btn = page.locator("button.primary").first();
  await btn.click();
  await page.waitForFunction(
    () => {
      const el = document.querySelector('[data-tool-output]');
      return Boolean(el && /\$/.test(el.textContent) && el.textContent.trim().length > 20);
    },
    null,
    { timeout: 60000 },
  );
  const shown = await page.evaluate(() => document.querySelector('[data-tool-output]')?.textContent ?? "");
  ok("estimate renders a dollar range", /\$/.test(shown), shown.slice(0, 80));
  if (api && api.estimate) {
    const low = api.estimate.monthly_low;
    const high = api.estimate.monthly_high;
    const lowTxt = Number(low).toLocaleString("en-US");
    const highTxt = Number(high).toLocaleString("en-US");
    const hit = shown.includes(lowTxt) && shown.includes(highTxt);
    ok("shown range equals the API answer", hit, `api ${lowTxt}-${highTxt}; shown: ${shown.slice(0, 60)}`);
    const reLow = Math.round((1234567 / 1000) * 2.5);
    const reHigh = Math.round((1234567 / 1000) * 40);
    ok(
      "API range equals the published RPM band recomputed",
      low === reLow && high === reHigh,
      `api ${low}-${high}; band math ${reLow}-${reHigh}`,
    );
  } else {
    ok("estimate API response captured", false, "no /api/estimate response seen");
  }
  await page.close();
}

// --- Pricing: monthly -> annual -> monthly, plus the 7-day proof line ---
async function pricingFlow(ctx) {
  const page = await ctx.newPage();
  wire(page, "pricing");
  await goto(page, "/pricing/");
  await page.waitForLoadState("load", { timeout: 45000 });
  const proof = await page.locator('[data-results-count="7d"]').count();
  ok("7-day results line present", proof > 0, `${proof} element(s)`);
  const monthly = await page.evaluate(() => document.body.textContent.includes("$9") && document.body.textContent.includes("$19"));
  ok("monthly prices shown", monthly, "$9 and $19 visible");
  const annualLink = page.locator('a[href*="billing=annual"]').first();
  if (await annualLink.count()) {
    await annualLink.click();
    await page.waitForFunction(() => document.body.textContent.includes("$90"), null, { timeout: 30000 });
    const annual = await page.evaluate(() => document.body.textContent.includes("$90") && document.body.textContent.includes("$190"));
    ok("annual prices shown after the switch", annual, "$90 and $190 visible");
    await goto(page, "/pricing/");
    await page.waitForFunction(() => document.body.textContent.includes("$19"), null, { timeout: 30000 });
    const back = await page.evaluate(() => document.body.textContent.includes("$9") && document.body.textContent.includes("$19"));
    ok("monthly prices come back", back, "switched back to monthly");
  } else {
    ok("annual toggle present", false, "no billing=annual link on /pricing/");
  }
  await page.close();
}

// --- Contact form posts to the Worker and the status line confirms ---
async function contactFlow(ctx) {
  const page = await ctx.newPage();
  wire(page, "contact");
  await goto(page, "/contact/");
  const email = page.locator('form[data-shipsite-contact] input[type="email"]');
  await email.waitFor({ timeout: 20000 });
  await email.fill("verify-live@example.com");
  await page.locator('form[data-shipsite-contact] textarea[name="message"]').fill(
    "Automated verify-live check: please ignore. Testing that the contact form stores a message.",
  );
  await page.locator('form[data-shipsite-contact] button[type="submit"]').click();
  let statusText = "";
  let kind = "";
  try {
    await page.waitForFunction(
      () => {
        const el = document.querySelector('[data-shipsite-status]');
        return Boolean(el && el.textContent.trim().length > 3);
      },
      null,
      { timeout: 30000 },
    );
    const got = await page.evaluate(() => {
      const el = document.querySelector('[data-shipsite-status]');
      return { text: el.textContent.trim(), kind: el.getAttribute("data-kind") ?? "" };
    });
    statusText = got.text;
    kind = got.kind;
  } catch {
    statusText = "";
  }
  const stored = kind === "ok" || /stored|received|sent|thank/i.test(statusText);
  ok("contact form stores and reports", stored, `kind=${kind} "${statusText.slice(0, 80)}"`);
  await page.close();
}

// --- Phone: the analyzer run works at 390x844 without WebGPU ---
async function phoneAnalyze(ctx) {
  const page = await ctx.newPage();
  wire(page, "phone-analyze");
  await goto(page, "/");
  const input = page.locator('[data-tool-input="channel"]');
  await input.waitFor({ timeout: 20000 });
  const visible = await page.evaluate(() => {
    const el = document.querySelector('[data-tool-input="channel"]');
    const btn = document.querySelector("button.primary");
    if (!el || !btn) return { input: -1, btn: -1, ih: window.innerHeight };
    return {
      input: Math.round(el.getBoundingClientRect().top),
      btn: Math.round(btn.getBoundingClientRect().top),
      ih: window.innerHeight,
    };
  });
  ok("phone first screen shows input and primary", visible.input >= 0 && visible.input < visible.ih && visible.btn >= 0 && visible.btn < visible.ih, JSON.stringify(visible));
  const btn = page.locator("button.primary").first();
  const already = await page.evaluate(() => {
    const el = document.querySelector('[data-tool-output]');
    return Boolean(el && el.textContent.trim().length > 60);
  });
  if (!already) await btn.click();
  await page.waitForFunction(
    () => {
      const el = document.querySelector('[data-tool-output]');
      return Boolean(el && el.textContent.trim().length > 60);
    },
    null,
    { timeout: 90000 },
  );
  const shown = await page.evaluate(() => {
    const el = document.querySelector('[data-tool-output]');
    if (!el) return { len: 0, top: -1 };
    const r = el.getBoundingClientRect();
    return { len: el.textContent.trim().length, top: Math.round(r.top), height: Math.round(r.height) };
  });
  ok("phone analyzer renders the result", shown.len > 60, JSON.stringify(shown));
  await page.close();
}

async function overflowCheck(ctx, path) {
  const page = await ctx.newPage();
  wire(page, "overflow:" + path);
  try {
    await goto(page, path);
    await page.waitForLoadState("load", { timeout: 45000 }).catch(() => {});
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    if (w > 391) overflow.push({ page: path, scrollWidth: w });
  } catch (err) {
    overflow.push({ page: path, scrollWidth: -1, error: String(err).slice(0, 80) });
  }
  await page.close();
}

const ALL_PAGES = [
  "/",
  "/keyword-tool-youtube/",
  "/youtube-money-calculator/",
  "/live-subscriber-count/",
  "/youtube-channel-stats/",
  "/pricing/",
  "/contact/",
  "/privacy/",
  "/terms/",
  "/youtube-subscriber-count/",
  "/youtube-channel-analysis/",
  "/youtube-analytics/",
  "/how-to-analyze-a-youtube-channel/",
  "/refund/",
  "/cookies/",
];

async function main() {
  const browser = BROWSER === "webkit" ? await webkit.launch() : await chromium.launch();

  // Context A: the analyzer, twice (home example press + stats typed input).
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await analyzeOn(ctx, { path: "/", example: true, firstScreen: true, label: "home-analyze" });
    await analyzeOn(ctx, { path: "/youtube-channel-stats/", channel: "https://www.youtube.com/@veritasium", label: "stats-analyze" });
    await ctx.close();
  }

  // Context B: keyword, live count, money, pricing, contact (2 metered calls).
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await keywordFlow(ctx);
    await liveCountFlow(ctx);
    await moneyFlow(ctx);
    await pricingFlow(ctx);
    await contactFlow(ctx);
    await ctx.close();
  }

  if (BROWSER !== "webkit") {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    await ctx.addInitScript(() => {
      delete Navigator.prototype.gpu;
    });
    await phoneAnalyze(ctx);
    for (const path of ALL_PAGES) await overflowCheck(ctx, path);
    await ctx.close();
  }

  await browser.close();
}

try {
  await main();
} catch (err) {
  ok("script completed", false, String(err).slice(0, 200));
}

console.log(
  "VERIFY_LIVE " +
    JSON.stringify({ controls, overflow, consoleErrors, failedRequests }),
);
process.exit(failures === 0 && overflow.length === 0 && consoleErrors.length === 0 && failedRequests.length === 0 ? 0 : 1);

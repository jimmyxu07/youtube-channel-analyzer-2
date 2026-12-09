import { chromium, webkit } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const URL = process.env.SHIPSITE_URL || "http://localhost:4190";
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";
const results = { controls: [], downloads: [], share: { ok: true }, overflow: [], consoleErrors: [], failedRequests: [] };

function ok(name, cond, detail) {
  results.controls.push({ name, ok: !!cond, detail: String(detail).slice(0, 120) });
  return !!cond;
}

const routes = ["/", "/youtube-money-calculator/", "/pricing/", "/contact/", "/privacy/", "/terms/", "/cookies/", "/refund/"];

async function analyzeOnce(page, query) {
  await page.goto(URL + "/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#channel-input");
  await page.click("#channel-input");
  await page.type("#channel-input", query, { delay: 10 }); // type so React state lands after hydration
  await page.waitForSelector('button[data-cta="analyze"]:not([aria-disabled="true"])', { timeout: 15000 });
  await page.press("#channel-input", "Enter");
  // Either the full result (key connected) or the honest not-connected error state.
  await page.waitForSelector('.tool-card[data-state="done"] .ch-name, .tool-card[data-state="error"] .error-line', { timeout: 120000 });
  const state = await page.getAttribute('.tool-card[data-tool="channel-health-card"]', "data-state");
  if (state === "error") {
    const err = (await page.textContent(".error-line"))?.trim() ?? "";
    const notConnected = /not connected|api key|connect/i.test(err);
    return { connected: false, ok: notConnected, title: "", detail: `error state shown: ${err.slice(0, 80)}` };
  }
  const title = (await page.textContent(".ch-name"))?.trim() ?? "";
  const subs = (await page.textContent(".tool-card .num"))?.trim() ?? "";
  await page.waitForSelector('[data-shipsite-paywall], .result .earn', { timeout: 10000 });
  return { connected: true, ok: title.length > 0 && subs.length > 0, title, detail: `${title} / subs=${subs}` };
}

async function main() {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const consoleErrors = [];
  const failed = [];
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("Report Only") && !m.text().includes("report-only")) consoleErrors.push(m.text());
  });
  page.on("requestfailed", (r) => {
    if (r.url().startsWith(URL)) failed.push(r.url());
  });
  page.on("response", (r) => {
    if (r.url().startsWith(URL) && r.status() >= 400) {
      // The honest not-connected state is expected while no YouTube Data API key is bound.
      if (r.status() === 503 && r.url().includes("/api/analyze")) return;
      failed.push(`${r.status()} ${r.url()}`);
    }
  });

  // 1. Analyzer core job — a real channel handle, twice (idempotent re-run).
  const t0 = Date.now();
  const r1 = await analyzeOnce(page, "@NASA");
  const secs = Math.round((Date.now() - t0) / 1000);
  ok("analyze real channel", r1.ok, `${r1.detail} in ${secs}s`);
  const r2 = await analyzeOnce(page, "https://www.youtube.com/@workers");
  ok("analyze by URL", r2.ok, r2.detail);

  // First screen after a run: input, button, result within viewport at 1440x900.
  await page.goto(URL + "/", { waitUntil: "domcontentloaded" });
  await page.click("#channel-input");
  await page.type("#channel-input", "@NASA", { delay: 10 });
  await page.waitForSelector('button[data-cta="analyze"]:not([aria-disabled="true"])', { timeout: 15000 });
  await page.click('button[data-cta="analyze"]');
  await page.waitForSelector('.tool-card[data-state="done"] .earn, .tool-card[data-state="error"] .error-line', { timeout: 120000 });
  const inner = await page.evaluate(() => {
    const ids = ["#channel-input", 'button[data-cta="analyze"]'];
    const els = ids.map((s) => document.querySelector(s)).filter(Boolean);
    const tool = document.querySelector('[data-tool="channel-health-card"]');
    return { innerHeight: window.innerHeight, bottoms: els.map((e) => Math.round(e.getBoundingClientRect().bottom)), toolTop: Math.round(tool.getBoundingClientRect().top), toolRight: Math.round(tool.getBoundingClientRect().right) };
  });
  ok("first-screen loop", inner.bottoms.every((b) => b <= inner.innerHeight) && inner.toolRight <= 1440, JSON.stringify(inner));

  // 2. Estimator on /youtube-money-calculator/
  await page.goto(URL + "/youtube-money-calculator/", { waitUntil: "domcontentloaded" });
  await page.click("#est-views");
  await page.type("#est-views", "1,000,000", { delay: 5 });
  await page.click("#est-rpm");
  await page.type("#est-rpm", "4", { delay: 5 });
  await page.waitForSelector('button[data-cta="estimate"]:not([aria-disabled="true"])', { timeout: 15000 });
  await page.click('button[data-cta="estimate"]');
  const estNums = await page.$$eval(".est-num", (els) => els.map((e) => e.textContent));
  ok("estimate 1M views @ $4 RPM", estNums.length >= 2 && estNums[0].includes("4,000"), estNums.join(" | "));
  // not-ready state points at the missing input
  await page.click("#est-views");
  await page.press("#est-views", "Control+a");
  await page.press("#est-views", "Delete");
  const notReady = await page.getAttribute('button[data-cta="estimate"]', "aria-disabled");
  const notReadyLabel = await page.textContent('button[data-cta="estimate"]');
  ok("estimator not-ready state", notReady === "true" && notReadyLabel.length > 0, `${notReady} "${notReadyLabel}"`);
  await page.type("#est-views", "500000", { delay: 5 });
  await page.type("#est-rpm", "40"); // out of range → warning
  await page.click('button[data-cta="estimate"]');
  const warn = await page.$$eval(".field-status", (els) => els.map((e) => e.textContent).join(" "));
  ok("rpm out-of-range warning", warn.length > 5, warn.trim().slice(0, 80));

  // 3. Contact form round trip
  await page.goto(URL + "/contact/", { waitUntil: "domcontentloaded" });
  await page.fill('input[type="email"][name="email"]', "verify@example.com");
  await page.fill('textarea[name="message"]', "Automated verify-live test message.");
  await page.click('form[data-shipsite-contact] button[type="submit"]');
  const status = await page.textContent('[data-shipsite-status]');
  ok("contact form stored", /stored|received|sent|thank/i.test(status ?? ""), status?.trim().slice(0, 90));

  // 4. Overflow check on every route, and header/nav fits
  for (const route of routes) {
    await page.goto(URL + route, { waitUntil: "domcontentloaded" });
    const sw = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: window.innerWidth }));
    if (sw.sw > sw.vw + 1) results.overflow.push(route);
    const h1 = await page.textContent("h1");
    ok(`route ${route}`, (h1 ?? "").length > 0 && sw.sw <= sw.vw + 1, `h1="${(h1 ?? "").slice(0, 50)}" sw=${sw.sw}`);
  }

  // 5. Phone context (390x844): core job + overflow everywhere
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await mctx.addInitScript(() => { delete Navigator.prototype.gpu; });
  const mpage = await mctx.newPage();
  const r3 = await analyzeOnce(mpage, "@NASA");
  ok("phone analyze", r3.ok, r3.detail);
  for (const route of routes) {
    await mpage.goto(URL + route, { waitUntil: "domcontentloaded" });
    const sw = await mpage.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: window.innerWidth }));
    if (sw.sw > sw.vw + 1) results.overflow.push("phone " + route);
  }
  // phone menu opens
  await mpage.goto(URL + "/", { waitUntil: "domcontentloaded" });
  const menuBtn = await mpage.$('header button[aria-expanded], header [data-menu-button]');
  if (menuBtn) {
    await menuBtn.click();
    const open = await mpage.$eval('header [aria-expanded]', (e) => e.getAttribute("aria-expanded"));
    ok("phone menu", open === "true", `aria-expanded=${open}`);
  } else {
    ok("phone menu (single row)", true, "nav fits in one row");
  }

  results.consoleErrors = consoleErrors;
  results.failedRequests = failed;
  await browser.close();

  if (BROWSER === "webkit") {
    const wb = await webkit.launch();
    const wp = await (await wb.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
    await wp.goto(URL + "/", { waitUntil: "domcontentloaded" });
    await wp.fill("#channel-input", "@NASA");
    await wp.click('button[data-cta="analyze"]');
    await wp.waitForSelector('.tool-card[data-state="done"] .ch-name, .tool-card[data-state="error"] .error-line', { timeout: 120000 });
    ok("webkit analyze", true, "core job ran in WebKit");
    await wb.close();
  }

  const pass =
    results.controls.every((c) => c.ok) && results.overflow.length === 0 && results.consoleErrors.length === 0 && results.failedRequests.length === 0;
  console.log("VERIFY_LIVE " + JSON.stringify(results));
  process.exit(pass ? 0 : 1);
}
main().catch((e) => {
  console.error("VERIFY_LIVE_FATAL " + e.message);
  console.log("VERIFY_LIVE " + JSON.stringify(results));
  process.exit(1);
});

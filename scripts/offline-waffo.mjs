// Offline acceptance for the site's Waffo payment handlers (backend/payments.mjs).
// Runs the REAL handlers with: a fixture RSA keypair, an in-memory D1-shaped
// store, and global fetch stubbed so only the offline fixture endpoints answer
// — anything else throws, so no real network call can happen and no live
// product, key or store is touched. Covers, per the payment rules:
//   signature gate, order ownership, amount + currency, entitlement grant,
//   duplicate delivery, refund revocation.
// Usage: node scripts/offline-waffo.mjs   (exit 0 = every check passed)

import { readFileSync } from "node:fs";
import { generateKeyPairSync, createSign } from "node:crypto";
import {
  paymentReady,
  handlePayCheckout,
  handlePayStatus,
  handlePayReturn,
  handlePayWebhook,
} from "../backend/payments.mjs";

// ---- fixture keys ----------------------------------------------------------
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const PUB = publicKey.export({ type: "spki", format: "pem" }).toString();
const PRIV = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
// The handlers call verifyWebhook(raw, signature) with no options, so the SDK
// resolves its "prod" key from this env var first — point it at the fixture key.
process.env.WAFFO_WEBHOOK_PROD_PUBLIC_KEY = PUB;

// ---- in-memory D1-shaped store --------------------------------------------
const src = readFileSync(new URL("../backend/auth.mjs", import.meta.url), "utf8");
const cookieName = src.match(/SESSION_COOKIE\s*=\s*"([^"]+)"/)?.[1] ?? "shipsite_session";

const rows = { orders: [], plans: [], events: [] };
const account = { id: "acc_buyer000000000000000001", email: "buyer@offline.invalid", name: "Buyer", picture: "" };
const sessionId = "ses_offline000000000000001";
const now = new Date().toISOString();
const q = (s) => s.replace(/\s+/g, " ").trim();

function setOrderStatus(id, to, guardSql) {
  const order = rows.orders.find((o) => o.id === id);
  if (!order) return { meta: { changes: 0 } };
  const from = order.status;
  const ok = guardSql.includes("!= 'completed'") ? from !== "completed" : guardSql.includes("!= 'refunded'") ? from !== "refunded" : from === "pending";
  if (ok) order.status = to;
  return { meta: { changes: ok ? 1 : 0 } };
}

const db = {
  prepare(sqlRaw) {
    const sql = q(sqlRaw);
    return {
      bind(...args) {
        return {
          async first() {
            if (sql.startsWith("SELECT a.id, a.email")) {
              const s = rows.session;
              return s && s.id === args[0] && s.expires_at > args[1] ? { ...account } : null;
            }
            if (sql.includes("FROM orders WHERE provider_ref")) return rows.orders.find((o) => o.provider_ref === args[0]) ?? null;
            if (sql.includes("FROM orders WHERE id")) return rows.orders.find((o) => o.id === args[0]) ?? null;
            return null;
          },
          async run() {
            if (sql.startsWith("INSERT INTO orders")) {
              const [id, accountId, tierId, amountUsd, providerRef, createdAt] = args;
              rows.orders.push({ id, account_id: accountId, tier_id: tierId, amount_usd: amountUsd, status: "pending", provider_ref: providerRef, created_at: createdAt });
              return { meta: { changes: 1 } };
            }
            if (sql.startsWith("INSERT INTO account_plans")) {
              const [accountId, tier, period, renewsAt] = args;
              const existing = rows.plans.find((p) => p.account_id === accountId);
              if (existing) Object.assign(existing, { tier_id: tier, period, renews_at: renewsAt, canceled_at: null });
              else rows.plans.push({ account_id: accountId, tier_id: tier, period, renews_at: renewsAt, canceled_at: null });
              return { meta: { changes: 1 } };
            }
            if (sql.startsWith("INSERT INTO shipsite_events")) {
              rows.events.push({ name: args[1], props: JSON.parse(args[3]) });
              return { meta: { changes: 1 } };
            }
            if (sql.startsWith("DELETE FROM account_plans")) {
              const before = rows.plans.length;
              rows.plans = rows.plans.filter((p) => p.account_id !== args[0]);
              return { meta: { changes: before - rows.plans.length } };
            }
            if (sql.startsWith("UPDATE orders")) {
              const id = args[0];
              if (sql.includes("SET status = 'completed'")) return setOrderStatus(id, "completed", sql);
              if (sql.includes("SET status = 'canceled'")) return setOrderStatus(id, "canceled", sql);
              if (sql.includes("SET status = 'refunded'")) return setOrderStatus(id, "refunded", sql);
            }
            throw new Error("offline_db_unmapped_sql: " + sql);
          },
        };
      },
    };
  },
};

// ---- fetch stub: fixture endpoints only ------------------------------------
const calls = [];
const sessionStatus = new Map(); // sessionId -> provider status for /v1/graphql
const GraphQLBackend = "https://api.waffo.ai/v1/graphql";
let checkoutCounter = 0;

globalThis.fetch = async (url, init) => {
  const u = String(url);
  const body = JSON.parse(init?.body ?? "{}");
  const record = { url: u, body };
  calls.push(record);
  const respond = (data) => new Response(JSON.stringify(data), { status: 200, headers: { "Content-Type": "application/json" } });
  if (u === "https://api.waffo.ai/v1/actions/auth/issue-session-token") return respond({ data: { token: "tok_offline_fixture_00000001" } });
  if (u === "https://api.waffo.ai/v1/actions/checkout/create-session") {
    const sid = `CSO${String(++checkoutCounter).padStart(23, "0")}`;
    sessionStatus.set(sid, "open");
    record.currency = body.currency;
    record.productId = body.productId;
    record.metadata = body.metadata;
    return respond({ data: { sessionId: sid, checkoutUrl: `https://checkout.offline.invalid/pay/${sid}` } });
  }
  if (u === GraphQLBackend) {
    const sid = body?.variables?.id ?? "";
    return respond({ data: { checkoutSession: { id: sid, status: sessionStatus.get(sid) ?? "open", orderId: `ORDO${sid.slice(3)}` } } });
  }
  throw new Error("network_disabled: offline harness refused " + u);
};

// ---- fixture env (never a real store, merchant or key) ---------------------
const pid = (t, p) => "PROD_" + `${t}${p}offline`.padEnd(22, "0");
const env = {
  SHIPSITE_ENVIRONMENT: "production",
  SHIPSITE_PROJECT_ID: "prj_offline_fixture",
  PAYMENT_MERCHANT_ID: "MER_offlinefixture00000000",
  PAYMENT_PRIVATE_KEY: PRIV,
  PAYMENT_TEST_MERCHANT_ID: "MER_offlinefixture00000000",
  PAYMENT_TEST_PRIVATE_KEY: PRIV,
  WAFFO_STORE_ID: "STO_" + "offline".padEnd(22, "0"),
  WAFFO_PRODUCT_PRO_MONTHLY: pid("pro", "monthly"),
  WAFFO_PRODUCT_PRO_YEARLY: pid("pro", "yearly"),
  WAFFO_PRODUCT_STUDIO_MONTHLY: pid("studio", "monthly"),
  WAFFO_PRODUCT_STUDIO_YEARLY: pid("studio", "yearly"),
  DB: db,
};
rows.session = { id: sessionId, expires_at: new Date(Date.now() + 864e5).toISOString() };

// ---- helpers ---------------------------------------------------------------
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok, detail });
const browserRequest = (url, extra = {}) =>
  new Request(url, { headers: { Accept: "text/html,application/json", Cookie: `${cookieName}=${sessionId}`, ...(extra.headers ?? {}) } });
const sign = (raw, key = PRIV) => {
  const t = String(Date.now());
  const v1 = createSign("RSA-SHA256").update(`${t}.${raw}`).sign(key, "base64");
  return `t=${t},v1=${v1}`;
};
const webhookEvent = (type, data, key = PRIV) => {
  const raw = JSON.stringify({ eventType: type, data });
  return new Request("https://site.invalid/api/pay/webhook", { method: "POST", headers: { "Content-Type": "application/json", "X-Waffo-Signature": sign(raw, key) }, body: raw });
};
const checkout = async (plan, billing) =>
  handlePayCheckout(browserRequest(`https://site.invalid/api/pay/checkout?plan=${plan}${billing ? `&billing=${billing}` : ""}`), env, {});
const plansFor = (id) => rows.plans.filter((p) => p.account_id === id);
const events = (name) => rows.events.filter((e) => e.name === name);

// ---- the checks ------------------------------------------------------------
const ready = paymentReady(env);
check("paymentReady live + full catalog", ready.ready === true && ready.mode === "live" && ready.catalog.length === 4, JSON.stringify(ready));

const status = await (await handlePayStatus(env)).json();
check(
  "pay/status ladder ids",
  status.mode === "live" &&
    status.products.pro === env.WAFFO_PRODUCT_PRO_MONTHLY &&
    status.products["pro-annual"] === env.WAFFO_PRODUCT_PRO_YEARLY &&
    status.products.studio === env.WAFFO_PRODUCT_STUDIO_MONTHLY &&
    status.products["studio-annual"] === env.WAFFO_PRODUCT_STUDIO_YEARLY,
  JSON.stringify(status.products),
);

// checkout requires a signed-in account (order ownership starts here)
try {
const anon = await handlePayCheckout(new Request("https://site.invalid/api/pay/checkout?plan=pro", { headers: { Accept: "application/json" } }), env, {});
check("checkout without account rejected", anon.status === 401, String(anon.status));
const anonJson = await anon.json();
check("anonymous checkout grants nothing", anonJson.error?.code === "sign_in_required" && rows.orders.length === 0, JSON.stringify(anonJson));

// direct probe: surface the provider/SDK error the handler swallows
try {
  const { WaffoPancake } = await import("@waffo/pancake-ts");
  await new WaffoPancake({ merchantId: env.PAYMENT_MERCHANT_ID, privateKey: PRIV, environment: "prod" })
    .checkout.authenticated.create({
      storeId: env.WAFFO_STORE_ID,
      productId: pid("pro", "monthly"),
      currency: "USD",
      buyerIdentity: { accountId: "ACC_offlinefixture00000000" },
      successUrl: "https://site.invalid/api/pay/return",
      expiresInSeconds: 86400,
      metadata: { project: env.SHIPSITE_PROJECT_ID, tier: "pro", period: "monthly" },
    });
  console.log("PROBE ok");
} catch (e) {
  console.log("PROBE fail:", e?.message, JSON.stringify(e?.errors ?? e?.cause ?? String(e)));
}

// one checkout per tier; record the pending order each session creates
const ladder = [
  { plan: "pro", amount: 9, tier: "pro", period: "monthly" },
  { plan: "pro-annual", amount: 90, tier: "pro", period: "yearly" },
  { plan: "studio", amount: 29, tier: "studio", period: "monthly" },
  { plan: "studio-annual", amount: 290, tier: "studio", period: "yearly" },
];
const sessions = {};
for (const step of ladder) {
  const res = await checkout(step.plan);
  if (res.status !== 302) {
    let detail = String(res.status);
    try {
      const body = await res.text();
      detail += " " + body;
    } catch {}
    check(`checkout ${step.plan} redirects to provider`, false, detail);
    break;
  }
  const sid = (res.headers.get("Location") ?? "").split("/").pop().split("#")[0];
  sessions[step.plan] = sid;
  const order = rows.orders.find((o) => o.provider_ref === sid);
  check(
    `order ${step.plan} persisted bound to buyer`,
    Boolean(order) && order.account_id === account.id && `${order.tier_id}` === `${step.tier}:${step.period}`,
    JSON.stringify(order ?? null),
  );
  check(`order ${step.plan} amount USD ${step.amount}`, order?.amount_usd === step.amount, String(order?.amount_usd));
  const provider = calls.find((c) => c.url.includes("create-session") && c.body.sessionId === undefined && c.productId === env[`WAFFO_PRODUCT_${step.tier.toUpperCase()}_${step.period === "yearly" ? "YEARLY" : "MONTHLY"}`]);
  check(
    `checkout ${step.plan} charges USD with project+tier metadata`,
    provider?.currency === "USD" && provider?.metadata?.project === env.SHIPSITE_PROJECT_ID && provider?.metadata?.tier === step.tier && provider?.metadata?.period === step.period,
    JSON.stringify(provider ?? null),
  );
}
check("four pending orders, one per ladder step", rows.orders.length === 4, String(rows.orders.length));

// entitlement: the provider's own record grants the plan, once
// (guarded: if the checkout ladder failed, the dependent checks below skip cleanly)
if (sessions.pro) {
sessionStatus.set(sessions.pro, "completed");
const returned = await handlePayReturn(browserRequest(`https://site.invalid/api/pay/return?session_id=${sessions.pro}`), env, {});
check("pay/return redirects to success", returned.status === 303 && returned.headers.get("Location").includes("purchase=success"), returned.headers.get("Location") ?? "");
check("entitlement granted to the order's buyer only", plansFor(account.id).length === 1 && plansFor(account.id)[0].tier_id === "pro" && plansFor(account.id)[0].period === "monthly", JSON.stringify(rows.plans));
check("order flipped to completed", rows.orders.find((o) => o.provider_ref === sessions.pro)?.status === "completed");

// duplicate delivery: same completed session via return and via signed webhook
const again = await handlePayReturn(browserRequest(`https://site.invalid/api/pay/return?session_id=${sessions.pro}`), env, {});
check("repeat return still success, no double grant", again.headers.get("Location").includes("purchase=success") && plansFor(account.id).length === 1, JSON.stringify(rows.plans));
const dup = {
  sessionId: sessions.pro,
  orderId: `ORDO${sessions.pro.slice(3)}`,
  orderMetadata: { project: env.SHIPSITE_PROJECT_ID, tier: "pro", period: "monthly", accountId: account.id },
  planPrice: { total: "9.00", currency: "USD" },
};
const w1 = await handlePayWebhook(webhookEvent("checkout.completed", dup), env, {});
const w2 = await handlePayWebhook(webhookEvent("checkout.completed", dup), env, {});
check("webhook accepts signed delivery", w1.status === 200 && w2.status === 200);
check("duplicate webhook delivery grants nothing more", plansFor(account.id).length === 1 && events("purchase").length === 1, JSON.stringify({ plans: rows.plans, purchases: events("purchase") }));
check("order still completed exactly once", rows.orders.filter((o) => o.provider_ref === sessions.pro && o.status === "completed").length === 1);

// signature gate: a webhook signed by a foreign key grants nothing
const foreign = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const beforeEvents = rows.events.length;
const bad = await handlePayWebhook(webhookEvent("checkout.completed", { sessionId: sessions.studio, orderId: "ORDOforged" }, foreign), env, {});
check("foreign-signed webhook rejected 400", bad.status === 400, String(bad.status));
const badJson = await bad.json();
check("rejection names bad_signature and changes nothing", badJson.error?.code === "bad_signature" && rows.events.length === beforeEvents && plansFor(account.id).length === 1);

// order ownership: a paid session that is nobody's order grants no entitlement
const stranger = "acc_stranger000000000000001";
sessionStatus.set(sessions.studio, "completed");
const hijack = await handlePayWebhook(
  webhookEvent("checkout.completed", { sessionId: sessions.studio, orderId: `ORDO${sessions.studio.slice(3)}`, orderMetadata: { project: env.SHIPSITE_PROJECT_ID, tier: "studio", period: "monthly", accountId: stranger } }),
  env,
  {},
);
check("webhook grants only the stored order's buyer", hijack.status === 200 && plansFor(stranger).length === 0 && plansFor(account.id).length === 1, JSON.stringify(rows.plans));
// and /api/pay/return cannot be driven to credit a session that was never checked out
const ghost = await handlePayReturn(browserRequest("https://site.invalid/api/pay/return?session_id=CSOghost000000000000000001"), env, {});
check("unknown session returns unknown, grants nothing", ghost.headers.get("Location").includes("purchase=unknown") && rows.plans.length === 1);

// expired provider session: order canceled, nothing granted
const plansBeforeExpired = JSON.stringify(rows.plans);
sessionStatus.set(sessions["studio-annual"], "expired");
const expired = await handlePayReturn(browserRequest(`https://site.invalid/api/pay/return?session_id=${sessions["studio-annual"]}`), env, {});
const expiredOrder = rows.orders.find((o) => o.provider_ref === sessions["studio-annual"]);
check(
  "expired session cancels the order",
  expired.headers.get("Location").includes("purchase=canceled") && expiredOrder?.status === "canceled" && JSON.stringify(rows.plans) === plansBeforeExpired,
  JSON.stringify({ loc: expired.headers.get("Location"), status: expired.status, order: expiredOrder ?? null, plans: rows.plans }),
);

// refund revocation, keyed by refund id dedupe at the provider (orderId here)
const refund = await handlePayWebhook(webhookEvent("refund.succeeded", { orderId: sessions.pro, orderMetadata: { accountId: account.id, tier: "pro", period: "monthly" } }), env, {});
const refundAgain = await handlePayWebhook(webhookEvent("refund.succeeded", { orderId: sessions.pro, orderMetadata: { accountId: account.id, tier: "pro", period: "monthly" } }), env, {});
check(
  "refund revokes entitlement and refunds order once",
  refund.status === 200 && refundAgain.status === 200 && rows.plans.length === 0 && rows.orders.find((o) => o.provider_ref === sessions.pro)?.status === "refunded" && events("refund").length >= 1,
  JSON.stringify({ plans: rows.plans, refunds: events("refund"), status: refund.status, again: refundAgain.status }),
);
}

// every outbound call stayed on the offline fixture endpoints
check("no call left the offline fixture endpoints", calls.every((c) => c.url.startsWith("https://api.waffo.ai/")) && !calls.some((c) => c.currency && c.currency !== "USD"));

} catch (error) {
  check("harness completed without throwing", false, error?.stack ?? String(error));
}

// ---- report ----------------------------------------------------------------
let failed = 0;
for (const r of results) {
  if (!r.ok) failed++;
  console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.detail && !r.ok ? ` :: ${r.detail}` : ""}`);
}
console.log(`\noffline-waffo: ${results.length - failed}/${results.length} checks passed`);
if (failed) process.exit(1);

// The site's payments on Waffo ($SHIPSITE_PAYMENT_PROVIDER): checkout, return,
// portal, status and webhook, on the store bound in wrangler.toml
// (WAFFO_STORE_ID). The preview charges with the PAYMENT_TEST_* keys in test
// mode; production charges with the live PAYMENT_* keys. Entitlements are
// granted only from verified provider responses: a webhook whose signature
// does not verify grants nothing, and /api/pay/return grants only when the
// provider's own record says the checkout session was paid.

import { createHash, createPrivateKey, createSign } from "node:crypto";
import { WaffoPancake, verifyWebhook } from "@waffo/pancake-ts";
import { TIERS, resolveCheckoutTier, productFor, productCatalog } from "./plans.mjs";
import { currentAccount } from "./auth.mjs";

function isBrowser(request) {
  const accept = request.headers.get("accept") ?? "";
  return accept.includes("text/html");
}

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}

function errorJson(status, code, detail, headers = {}) {
  return json({ ok: false, error: { code, detail } }, status, headers);
}

function redirect(url, status = 303) {
  return new Response(null, { status, headers: { Location: url, "Cache-Control": "no-store" } });
}

// The environment this Worker runs in: production charges live, everything
// else charges test (preview and the dev Worker included).
function mode(env) {
  return env.SHIPSITE_ENVIRONMENT === "production" && env.PAYMENT_PRIVATE_KEY ? "live" : "test";
}

function privateKeyPem(env) {
  const raw = mode(env) === "live" ? env.PAYMENT_PRIVATE_KEY : env.PAYMENT_TEST_PRIVATE_KEY;
  return String(raw ?? "").replace(/\\n/g, "\n").trim();
}

function merchantId(env) {
  return mode(env) === "live" ? (env.PAYMENT_MERCHANT_ID ?? env.PAYMENT_TEST_MERCHANT_ID) : env.PAYMENT_TEST_MERCHANT_ID;
}

function loadPrivateKey(pem) {
  if (pem.includes("-----")) return createPrivateKey(pem);
  const der = Buffer.from(pem.replace(/\s+/g, ""), "base64");
  try {
    return createPrivateKey({ key: der, format: "der", type: "pkcs8" });
  } catch {
    return createPrivateKey({ key: der, format: "der", type: "pkcs1" });
  }
}

// The checkout can run: merchant id, private key, store binding, and the four
// product ids this tier ladder charges with.
export function paymentReady(env) {
  if (!env.WAFFO_STORE_ID || !merchantId(env) || !privateKeyPem(env)) {
    return { ready: false, reason: "keys_missing" };
  }
  if (productCatalog(env).length < 4) return { ready: false, reason: "products_missing" };
  return { ready: true, mode: mode(env), catalog: productCatalog(env) };
}

function waffoClient(env) {
  return new WaffoPancake({
    merchantId: merchantId(env),
    // The SDK wants the PEM/base64 string and normalizes it itself
    // (normalizePrivateKey); a KeyObject throws `raw.trim is not a function`.
    privateKey: privateKeyPem(env),
    environment: mode(env) === "live" ? "prod" : "test",
  });
}

// Signed REST call to Waffo's GraphQL endpoint (the same signing the store
// command uses), for the session read the SDK does not expose.
async function waffoGraphql(env, query, variables) {
  const body = JSON.stringify({ query, variables });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const digest = createHash("sha256").update(body).digest("base64");
  const headers = {
    "content-type": "application/json",
    "x-merchant-id": merchantId(env),
    "x-timestamp": timestamp,
    "x-signature": createSign("RSA-SHA256")
      .update(`POST\n/v1/graphql\n${timestamp}\n${digest}`)
      .sign(loadPrivateKey(privateKeyPem(env)), "base64"),
  };
  const response = await fetch("https://api.waffo.ai/v1/graphql", { method: "POST", headers, body });
  const answer = await response.json().catch(() => ({}));
  if (!response.ok || (Array.isArray(answer.errors) && answer.errors.length)) {
    throw new Error(`waffo_graphql_${response.status}`);
  }
  return answer.data ?? {};
}

// Worker-owned funnel rows: checkout_started / checkout_completed / purchase /
// refund (the page may never write these names itself; events.mjs refuses them).
async function recordWorkerEvent(env, name, props) {
  if (!env.DB) return;
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const id = "evs_" + [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  try {
    await env.DB.prepare("INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(id, name, "/api/pay", JSON.stringify(props), new Date().toISOString(), "")
      .run();
  } catch {
    /* a lost funnel row must never fail the payment flow */
  }
}

function periodEnd(period, from = new Date()) {
  const end = new Date(from);
  if (period === "yearly") end.setUTCFullYear(end.getUTCFullYear() + 1);
  else end.setUTCMonth(end.getUTCMonth() + 1);
  return end.toISOString();
}

async function grantPlan(env, accountId, tier, period, renewsAt) {
  if (!env.DB || !accountId) return;
  await env.DB.prepare(
    `INSERT INTO account_plans (account_id, tier_id, period, renews_at, canceled_at)
     VALUES (?, ?, ?, ?, NULL)
     ON CONFLICT (account_id) DO UPDATE SET tier_id = excluded.tier_id, period = excluded.period,
       renews_at = excluded.renews_at, canceled_at = NULL`
  )
    .bind(accountId, tier, period === "yearly" ? "yearly" : "monthly", renewsAt ?? periodEnd(period))
    .run();
}

async function revokePlan(env, accountId) {
  if (!env.DB || !accountId) return;
  await env.DB.prepare("DELETE FROM account_plans WHERE account_id = ?").bind(accountId).run();
}

async function findOrder(env, providerRef) {
  if (!env.DB || !providerRef) return null;
  return (await env.DB.prepare("SELECT * FROM orders WHERE provider_ref = ?").bind(providerRef).first()) ?? null;
}

function amountUsd(data) {
  const raw = data?.planPrice?.total ?? data?.originalPayment?.total ?? data?.amount ?? "0";
  const value = Number.parseFloat(String(raw));
  return Number.isFinite(value) ? value : 0;
}

// The events Waffo actually sends (same set every store's webhook carries).
// The old handler listened for "checkout.completed" and
// "subscription.renewed"/"subscription.recovered", names Waffo never delivers,
// so a paid event could arrive and grant nothing.
const WEBHOOK_EVENTS = [
  "order.completed",
  "subscription.activated",
  "subscription.payment_succeeded",
  "subscription.updated",
  "subscription.canceling",
  "subscription.uncanceled",
  "subscription.canceled",
  "subscription.past_due",
  "refund.succeeded",
  "refund.failed",
];

// Waffo delivers nothing until the store has a webhook, and the live keys
// exist only on the production Worker — so registration happens there. It is
// idempotent (list first, create only when the live webhook is missing) and
// never fatal: a failed registration must not block a checkout, and the
// /api/pay/return path still grants server-side from the provider session.
async function ensureLiveWebhook(env, origin) {
  if (mode(env) !== "live" || !env.WAFFO_STORE_ID || !origin) return;
  const webhookUrl = `${origin}/api/pay/webhook`;
  try {
    const client = waffoClient(env);
    const listed = await client.graphql.query({
      query: `query($storeId: String!){ storeWebhooks(storeId: $storeId){ id url events testMode } }`,
      variables: { storeId: env.WAFFO_STORE_ID },
    });
    const hooks = Array.isArray(listed?.data?.storeWebhooks) ? listed.data.storeWebhooks : [];
    if (hooks.some((hook) => !hook.testMode && hook.url === webhookUrl)) return;
    await client.webhooks.add({
      storeId: env.WAFFO_STORE_ID,
      channel: "http",
      url: webhookUrl,
      events: WEBHOOK_EVENTS,
      testMode: false,
    });
    console.warn(`webhook_registered: ${webhookUrl}`);
  } catch (error) {
    console.warn(`webhook_register_failed: ${error?.message ?? error}`);
  }
}

// Flip the pending order to completed and grant the plan, exactly once
// (the UPDATE is guarded, so a retried webhook cannot double-grant or
// double-record).
async function completeOrder(env, order, orderId) {
  const result = await env.DB.prepare("UPDATE orders SET status = 'completed' WHERE id = ? AND status != 'completed'")
    .bind(order.id)
    .run();
  const [tier, period] = String(order.tier_id).split(":");
  if (result?.meta?.changes) {
    await grantPlan(env, order.account_id, tier, period);
    await recordWorkerEvent(env, "checkout_completed", { orderId, sessionId: order.provider_ref, tier, period });
    await recordWorkerEvent(env, "purchase", { tier, period, amount_usd: order.amount_usd, orderId });
  }
}

export async function handlePayCheckout(request, env, ctx) {
  const url = new URL(request.url);
  const origin = url.origin;
  const browser = isBrowser(request);
  const tier = resolveCheckoutTier(url.searchParams.get("plan"), url.searchParams.get("billing") ?? url.searchParams.get("billing_period"));
  if (!tier) {
    return browser
      ? redirect(`${origin}/pricing/?payment=unavailable`)
      : errorJson(400, "invalid_plan", "plan must be pro or studio, with billing=monthly or annual.");
  }
  const ready = paymentReady(env);
  const account = await currentAccount(request, env);
  if (!account) {
    if (browser) {
      return redirect(`${origin}/api/auth/google/start?returnTo=${encodeURIComponent(url.pathname + url.search)}`, 302);
    }
    return errorJson(401, "sign_in_required", "Sign in with Google before checkout.");
  }
  const productId = productFor(env, tier.tier, tier.period);
  if (!ready.ready || !productId) {
    return browser
      ? redirect(`${origin}/pricing/?payment=unavailable`)
      : errorJson(503, "payment_not_connected", "Payments are not connected yet.");
  }
  // The store's live webhook is registered lazily on the first live checkout
  // (the payment rules: never while the site is only being tested). Waffo's
  // API is read-only for webhooks from the client side, so this runs on the
  // Worker where the live key lives; a failure never blocks the checkout.
  if (ctx?.waitUntil && mode(env) === "live") {
    try {
      ctx.waitUntil(ensureLiveWebhook(env, origin));
    } catch {
      /* non-fatal */
    }
  }
  let result;
  try {
    result = await waffoClient(env).checkout.authenticated.create({
      productId,
      currency: "USD",
      buyerIdentity: account.id,
      successUrl: `${origin}/api/pay/return?plan=${tier.tier}&period=${tier.period}`,
      expiresInSeconds: 60 * 60 * 24,
      metadata: {
        project: env.SHIPSITE_PROJECT_ID,
        tier: tier.tier,
        period: tier.period,
        accountId: account.id,
      },
    });
  } catch (error) {
    // A browser click must land on a page, never on raw JSON (owner report
    // orq_rq7ojpg1nt: Pro subscribe on the preview returned an exception).
    console.warn(`checkout_create_failed: ${error?.message ?? error}`);
    return browser
      ? redirect(`${origin}/pricing/?payment=unavailable`)
      : errorJson(502, "provider_error", "The checkout could not be created. Try again in a moment.");
  }
  const sessionId = result?.sessionId ?? "";
  if (env.DB && sessionId) {
    try {
      const amount = tier.period === "yearly" ? TIERS[tier.tier].priceYearly : TIERS[tier.tier].priceMonthly;
      await env.DB.prepare(
        "INSERT INTO orders (id, account_id, tier_id, amount_usd, status, provider, provider_ref, created_at) VALUES (?, ?, ?, ?, 'pending', 'waffo', ?, ?)"
      ).bind(
        `ord_${crypto.randomUUID().replaceAll("-", "").slice(0, 20)}`,
        account.id,
        `${tier.tier}:${tier.period}`,
        amount,
        sessionId,
        new Date().toISOString(),
      ).run();
    } catch {
      /* the grant path re-checks with the provider */
    }
  }
  await recordWorkerEvent(env, "checkout_started", { tier: tier.tier, period: tier.period, sessionId });
  return browser ? redirect(result.checkoutUrl, 302) : json({ ok: true, checkoutUrl: result.checkoutUrl, sessionId });
}

export async function handlePayReturn(request, env, ctx) {
  const url = new URL(request.url);
  const origin = url.origin;
  const browser = isBrowser(request);
  // A browser must always land on a page, never on an error; a script's call
  // (fetch, Accept: application/json) gets the same fact as JSON.
  const land = (state, planId = "") => {
    const planQuery = planId ? `&plan=${encodeURIComponent(planId)}` : "";
    return browser
      ? redirect(`${origin}/pricing/?purchase=${state}${planQuery}`)
      : json({ ok: state === "success", purchase: state, ...(planId ? { plan: planId } : {}) });
  };
  const sessionId =
    url.searchParams.get("session_id") ??
    url.searchParams.get("sessionId") ??
    url.searchParams.get("checkoutSessionId") ??
    url.searchParams.get("cs") ??
    "";
  if (!sessionId) return land("unknown");
  let order = null;
  try {
    order = await findOrder(env, sessionId);
  } catch {
    /* no database bound or read failed: the browser still lands on a page */
    return land("unknown");
  }
  if (!order) return land("unknown");
  if (order.status === "completed") return land("success", order.tier_id);
  // Still pending in our record: ask the provider once, then trust its answer.
  try {
    const data = await waffoGraphql(env, "query($id: String!) { checkoutSession(id: $id) { id status orderId } }", { id: sessionId });
    const session = data?.checkoutSession;
    if (session?.status === "completed") {
      await completeOrder(env, order, session.orderId ?? "");
      return land("success", order.tier_id);
    }
    if (session?.status === "expired" || session?.status === "canceled") {
      await env.DB.prepare("UPDATE orders SET status = 'canceled' WHERE id = ? AND status = 'pending'").bind(order.id).run();
      return land("canceled");
    }
  } catch {
    /* provider read failed: send the visitor back with the pending state */
  }
  return land("pending");
}

export async function handlePayPortal(request, env, ctx) {
  const url = new URL(request.url);
  const origin = url.origin;
  const browser = isBrowser(request);
  const ready = paymentReady(env);
  const account = await currentAccount(request, env);
  if (!account) {
    if (browser) {
      return redirect(`${origin}/api/auth/google/start?returnTo=${encodeURIComponent("/api/pay/portal")}`, 302);
    }
    return errorJson(401, "sign_in_required", "Sign in with Google to open billing.");
  }
  if (!ready.ready) {
    return browser
      ? redirect(`${origin}/pricing/?payment=unavailable`)
      : errorJson(503, "payment_not_connected", "Payments are not connected yet.");
  }
  const link = await waffoClient(env).auth.createCustomerPortalLink({ storeId: env.WAFFO_STORE_ID, buyerIdentity: account.id });
  const portalUrl = link?.portalUrl ?? link?.url ?? "";
  if (!portalUrl) {
    return browser
      ? redirect(`${origin}/pricing/?payment=unavailable`)
      : errorJson(502, "provider_error", "The billing portal could not be opened. Try again in a moment.");
  }
  return browser ? redirect(portalUrl, 302) : json({ ok: true, portalUrl });
}

// What the pricing page reads to decide whether a checkout control belongs on
// the page at all: no keys or products bound, no checkout control.
export function handlePayStatus(request, env, ctx) {
  // Same lazy live-webhook registration as checkout (idempotent, live mode
  // only): /api/pay/status is polled without a sign-in, so this is the path
  // that registers the webhook on a live site as soon as it serves traffic.
  if (ctx?.waitUntil && mode(env) === "live") {
    try {
      ctx.waitUntil(ensureLiveWebhook(env, new URL(request.url).origin));
    } catch {
      /* non-fatal */
    }
  }
  const ready = paymentReady(env);
  return json({
    ok: true,
    keysBound: Boolean(env.WAFFO_STORE_ID && merchantId(env) && privateKeyPem(env)),
    mode: mode(env) === "live" ? "live" : "test",
    project: env.SHIPSITE_PROJECT_ID,
    products: Object.fromEntries(productCatalog(env).map((entry) => [entry.period === "yearly" ? `${entry.tier}-annual` : entry.tier, entry.id])),
  });
}

export async function handlePayWebhook(request, env, ctx) {
  const raw = await request.text();
  const signature = request.headers.get("x-waffo-signature") ?? "";
  // Verify FIRST: an unsigned or wrongly signed webhook grants nothing,
  // whatever else is (or is not) wrong with the payment setup.
  if (!signature) return errorJson(400, "bad_signature", "The webhook carries no signature.");
  let event;
  try {
    event = verifyWebhook(raw, signature);
  } catch {
    return errorJson(400, "bad_signature", "The webhook signature did not verify.");
  }
  const type = event?.eventType ?? event?.type ?? "";
  const data = event?.data ?? {};
  const metadata = data.orderMetadata ?? data.metadata ?? {};
  const orderId = data.orderId ?? data.checkoutSession?.orderId ?? "";
  const sessionId = data.sessionId ?? data.checkoutSession?.id ?? "";
  try {
    // Waffo's real event name for a finished checkout is "order.completed"
    // (the store's own webhooks deliver it; "checkout.completed" never arrives).
    if (type === "checkout.completed" || type === "order.completed") {
      const order = sessionId ? await findOrder(env, sessionId) : null;
      if (order) {
        await completeOrder(env, order, orderId);
      } else if (
        metadata.project === env.SHIPSITE_PROJECT_ID &&
        (metadata.tier === "pro" || metadata.tier === "studio") &&
        metadata.accountId
      ) {
        // No order row (e.g. the insert failed at checkout time): grant only on
        // the checkout's own metadata binding, never from a lookup.
        const tier = metadata.tier;
        const period = metadata.period === "yearly" ? "yearly" : "monthly";
        await grantPlan(env, metadata.accountId, tier, period);
        await recordWorkerEvent(env, "purchase", { tier, period, amount_usd: amountUsd(data), orderId });
      } else {
        await recordWorkerEvent(env, "purchase", { tier: metadata.tier ?? "", period: metadata.period ?? "", amount_usd: amountUsd(data), orderId });
      }
    } else if (
      type === "subscription.activated" ||
      type === "subscription.payment_succeeded" ||
      type === "subscription.uncanceled"
    ) {
      const tier = metadata.tier ?? "";
      const accountId = metadata.accountId ?? "";
      if ((tier === "pro" || tier === "studio") && accountId) {
        const period = metadata.period === "yearly" ? "yearly" : "monthly";
        await grantPlan(env, accountId, tier, period, data.currentPeriodEnd ?? undefined);
        await recordWorkerEvent(env, "purchase", { tier, period, amount_usd: amountUsd(data), orderId });
      }
    } else if (type === "subscription.canceled") {
      await revokePlan(env, metadata.accountId ?? "");
    } else if (type === "refund.succeeded") {
      const order = orderId ? await findOrder(env, orderId) : null;
      if (order) {
        await env.DB.prepare("UPDATE orders SET status = 'refunded' WHERE id = ? AND status != 'refunded'").bind(order.id).run();
        await recordWorkerEvent(env, "refund", { tier: order.tier_id, amount_usd: order.amount_usd, orderId });
        await revokePlan(env, order.account_id);
      } else if (metadata.accountId) {
        await revokePlan(env, metadata.accountId);
        await recordWorkerEvent(env, "refund", { tier: metadata.tier ?? "", amount_usd: amountUsd(data), orderId });
      }
    }
  } catch {
    // A processing failure still answers 200 so Waffo does not storm retries
    // for an event we cannot use; state discrepancies heal on the next
    // renewal or on /api/pay/return.
  }
  return json({ ok: true });
}

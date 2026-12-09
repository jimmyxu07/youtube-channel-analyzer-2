"use client";

// Channel health card — server-run tool (POST /api/analyze).
// DOM contract: data-capability="channel-health" data-operation="tool-spec",
// data-tool-input="channel", .capability-actions button.primary,
// data-tool-output, data-tool-blocker on error states.
// Every word comes from the strings prop (lib/ui-strings), never inline.

import { useEffect, useRef, useState } from "react";
import { formatMessage, formatNumber, type UiStrings } from "@/lib/ui-strings";
import { taskAttempt, track } from "@/lib/track";

type Month = { month: string; views: number | null };
type Outlier = { videoId: string; title: string; views: number };
type HealthCard = {
  source: string;
  dataGaps: string[];
  title: string | null;
  channelId: string;
  avatar: string | null;
  subscribers: number | null;
  subscribersText: string | null;
  uploadsPerWeek: number | null;
  recentVideos: number;
  totalRecentViews: number;
  avgViewsPerVideo: number | null;
  outliers: Outlier[];
  monthlyViews: Month[];
  earningsEstimate: {
    monthlyLow: number;
    monthlyHigh: number;
    yearlyLow: number;
    yearlyHigh: number;
  } | null;
  similarChannels: { channelId: string; title: string }[];
};

type Status = { kind: "info" | "error"; text: string } | null;
type Blocker = "login_required" | "quota_exhausted" | "site_daily_cap" | "api_key_missing" | null;

const SAMPLE_CHANNEL = "UCX6OQ3DkcsbYNE6H8uQQuVA";
const STORAGE_KEY = "channel-health-input";

function fmt(n: number | null | undefined, lang: string): string {
  if (n == null || !Number.isFinite(n)) return "";
  if (Math.abs(n) >= 1e6) return formatNumber(n / 1e6, lang, { maximumFractionDigits: 1 }) + "M";
  if (Math.abs(n) >= 1e4) return formatNumber(n / 1e3, lang, { maximumFractionDigits: 1 }) + "K";
  return formatNumber(Math.round(n), lang);
}

function money(n: number, lang: string): string {
  return "$" + formatNumber(Math.round(n), lang);
}

function monthLabel(key: string, lang: string): string {
  const d = new Date(key + "-01T00:00:00Z");
  return d.toLocaleDateString(lang, { month: "short", timeZone: "UTC" });
}

export default function ChannelHealthTool({ strings }: { strings: UiStrings }) {
  const lang = "en";
  const [value, setValue] = useState(SAMPLE_CHANNEL);
  const [state, setState] = useState<"idle" | "working" | "success" | "error">("idle");
  const [blocker, setBlocker] = useState<Blocker>(null);
  const [status, setStatus] = useState<Status>(null);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<string | null>(null);
  const [card, setCard] = useState<HealthCard | null>(null);
  const [allowance, setAllowance] = useState<string | null>(null);
  const [quota, setQuota] = useState<{ title: string; detail: string; planLine: string | null } | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  // A sign-in reloads the page: restore what the visitor had typed.
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        setValue(saved);
        sessionStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      /* storage unavailable */
    }
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  function startProgress() {
    setProgress(4);
    setStage(strings.chWorkingResolve);
    if (timer.current) clearInterval(timer.current);
    timer.current = setInterval(() => {
      setProgress((p) => {
        const next = Math.min(92, p + 3 + Math.random() * 4);
        setStage(next < 45 ? strings.chWorkingResolve : next < 80 ? strings.chWorkingFetch : strings.chWorkingCompute);
        return next;
      });
    }, 450);
  }

  function stopProgress() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setStage(null);
    setProgress(0);
  }

  function saveInputForSignIn() {
    try {
      sessionStorage.setItem(STORAGE_KEY, value);
    } catch {
      /* storage unavailable */
    }
  }

  async function run(event: React.FormEvent) {
    event.preventDefault();
    const input = value.trim();
    if (!input) {
      setState("error");
      setBlocker(null);
      setCard(null);
      setStatus({ kind: "error", text: strings.chEmptyInput });
      return;
    }
    const attempt = taskAttempt("channel-health");
    track("task_start", { tool: "channel-health", attempt_id: attempt.id, retry: attempt.retry || undefined });
    setState("working");
    setBlocker(null);
    setCard(null);
    setQuota(null);
    setStatus(null);
    startProgress();
    let data: { ok?: boolean; card?: HealthCard; error?: { code?: string; detail?: string }; allowance?: { resets_at?: string }; upgrade?: { tier?: string; name?: string; price_usd?: number; limit?: number; period?: string } | null } | null = null;
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ channel: input }),
      });
      const rem = res.headers.get("X-Allowance-Remaining");
      const lim = res.headers.get("X-Allowance-Limit");
      const period = res.headers.get("X-Allowance-Period");
      if (rem !== null && lim !== null && period !== null) {
        setAllowance(formatMessage(strings.chAllowanceLeft, { left: rem, limit: lim, period }));
      }
      data = await res.json().catch(() => null);
      if (res.ok && data?.ok && data.card) {
        stopProgress();
        setCard(data.card);
        track("task_complete", { tool: "channel-health", attempt_id: attempt.id });
        setState("success");
        return;
      }
      const code = data?.error?.code ?? (res.status === 404 ? "channel_not_found" : res.status === 400 ? "invalid_channel" : "network_error");
      track("task_error", { tool: "channel-health", attempt_id: attempt.id, reason: code });
      stopProgress();
      setState("error");
      if (code === "login_required") {
        setBlocker("login_required");
        saveInputForSignIn();
        setQuota({ title: strings.chQuotaTitle, detail: strings.chQuotaDetail, planLine: null });
      } else if (code === "quota_exhausted") {
        setBlocker("quota_exhausted");
        const up = data?.upgrade ?? null;
        setQuota({
          title: strings.chQuotaTitle,
          detail: up ? formatMessage(strings.chUpgradeLine, { name: up.name ?? up.tier ?? "Pro", price: up.price_usd ?? 9, limit: up.limit ?? 500, period: up.period ?? "month" }) : strings.chQuotaDetail,
          planLine: up ? strings.chSeePlans : null,
        });
      } else if (code === "site_daily_cap") {
        setBlocker("site_daily_cap");
        setQuota({ title: strings.chQuotaTitle, detail: strings.chDailyCap, planLine: strings.chSeePlans });
      } else if (code === "api_key_missing") {
        setBlocker("api_key_missing");
        setStatus({ kind: "error", text: strings.chApiKeyMissing });
      } else if (code === "quota_unavailable") {
        setBlocker(null);
        setStatus({ kind: "error", text: strings.chErrorNetwork });
      } else if (code === "channel_not_found") {
        setStatus({ kind: "error", text: strings.chErrorNotFound });
      } else if (code === "invalid_channel") {
        setStatus({ kind: "error", text: strings.chErrorInvalid });
      } else {
        setStatus({ kind: "error", text: data?.error?.detail || strings.chErrorNetwork });
      }
    } catch {
      stopProgress();
      setState("error");
      track("task_error", { tool: "channel-health", attempt_id: attempt.id, reason: "network_error" });
      setStatus({ kind: "error", text: strings.chErrorNetwork });
    }
  }

  const ready = value.trim().length > 0;
  const months = card?.monthlyViews ?? [];
  const monthValues = months.map((m) => m.views).filter((v): v is number => v != null && v > 0);
  const maxViews = monthValues.length ? Math.max(...monthValues) : 0;

  return (
    <section
      className="tool-card"
      data-capability="channel-health"
      data-operation="tool-spec"
      data-state={state}
      data-tool-blocker={blocker ?? undefined}
      aria-label={strings.chCardLabel}
    >
      <form noValidate onSubmit={run}>
        <label className="field-label" htmlFor="channel-health-input">
          {strings.chLabel}
        </label>
        <input
          id="channel-health-input"
          className="input"
          type="text"
          data-tool-input="channel"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={strings.chPlaceholder}
          autoComplete="off"
          spellCheck={false}
        />
        <div className="example-row">
          <button
            type="button"
            className="btn btn-secondary example-btn"
            data-shipsite-example
            onClick={() => {
              setValue("@mkbhd");
              setState("idle");
              setStatus(null);
            }}
          >
            {strings.chExampleLabel}
          </button>
          <span className="example-credit">
            <a
              data-shipsite-example-credit
              className="quiet-link"
              href="https://www.youtube.com/@mkbhd"
              rel="noopener"
            >
              {strings.chExampleCredit} youtube.com/@mkbhd
            </a>
          </span>
        </div>
        <div className="capability-actions">
          <button
            type="submit"
            className="btn btn-primary primary"
            data-jtbd-action="analyze-channel"
            aria-disabled={!ready || undefined}
            aria-busy={state === "working" || undefined}
            onClick={(e) => {
              if (!ready) {
                e.preventDefault();
                setState("error");
                setStatus({ kind: "error", text: strings.chEmptyInput });
              }
            }}
          >
            {state === "working" ? strings.chStartWorking : ready ? strings.chStartReady : strings.chStartWaiting}
          </button>
        </div>
      </form>

      {state === "working" ? (
        <div className="tool-progress" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
          <div className="track">
            <div className="fill" style={{ width: `${progress}%` }} />
          </div>
          <p className="tool-status" role="status">{stage}</p>
        </div>
      ) : null}

      {status ? (
        <p className="tool-status" data-kind={status.kind} role="status">
          {status.text}
        </p>
      ) : null}

      {quota ? (
        <div className="cap-note">
          <h3>{quota.title}</h3>
          <p>{quota.detail}</p>
          {quota.planLine ? (
            <p>
              <a className="quiet-link" href="/pricing/">
                {quota.planLine}
              </a>
            </p>
          ) : null}
        </div>
      ) : null}

      {allowance && state !== "error" ? <p className="allowance-line">{allowance}</p> : null}

      <div data-tool-output>
        {state === "idle" ? <p className="tool-status">{strings.chHint}</p> : null}

        {card ? (
          <div className="health-card" data-state="result">
            <header className="card-head">
              {card.avatar ? <img src={card.avatar} alt="" width={56} height={56} /> : null}
              <div>
                <h3>{card.title ?? card.channelId}</h3>
                {card.subscribersText ? <p className="sub-line">{card.subscribersText}</p> : null}
              </div>
            </header>

            <dl className="health-vitals">
              <div className="vital">
                <dt>{strings.chSubscribers}</dt>
                <dd>{card.subscribers != null ? fmt(card.subscribers, lang) : "—"}</dd>
              </div>
              <div className="vital">
                <dt>{strings.chUploads}</dt>
                <dd>{card.uploadsPerWeek != null ? formatNumber(card.uploadsPerWeek, lang, { maximumFractionDigits: 1 }) : "—"}</dd>
              </div>
              <div className="vital">
                <dt>{strings.chTotalViews}</dt>
                <dd>{fmt(card.totalRecentViews, lang)}</dd>
              </div>
              <div className="vital">
                <dt>{strings.chAvgViews}</dt>
                <dd>{card.avgViewsPerVideo != null ? fmt(card.avgViewsPerVideo, lang) : "—"}</dd>
              </div>
            </dl>

            {card.earningsEstimate ? (
              <div className="est-block">
                <h4>{strings.chEstimate}</h4>
                <p className="est-figures">
                  <strong>
                    {money(card.earningsEstimate.monthlyLow, lang)}–{money(card.earningsEstimate.monthlyHigh, lang)}
                  </strong>{" "}
                  {strings.chEstimateMonthly}
                  <span aria-hidden="true"> · </span>
                  <strong>
                    {money(card.earningsEstimate.yearlyLow, lang)}–{money(card.earningsEstimate.yearlyHigh, lang)}
                  </strong>{" "}
                  {strings.chEstimateYearly}
                </p>
                <p className="estimate-note">{strings.chUnofficial}</p>
              </div>
            ) : null}

            {maxViews > 0 ? (
              <figure className="growth-figure">
                <figcaption>{strings.chGrowthTitle}</figcaption>
                <div
                  className="months-chart"
                  role="img"
                  aria-label={formatMessage(strings.chGrowthAlt, { count: String(monthValues.length) })}
                >
                  {months.map((m) => {
                    const h = m.views && maxViews ? Math.max(3, Math.round((m.views / maxViews) * 100)) : 2;
                    return (
                      <div
                        key={m.month}
                        className="month-bar"
                        style={{ height: `${h}%` }}
                        title={`${monthLabel(m.month, lang)}: ${m.views != null ? fmt(m.views, lang) : "—"}`}
                      />
                    );
                  })}
                </div>
                <div className="chart-axis" aria-hidden="true">
                  <span>{months.length ? monthLabel(months[0].month, lang) : ""}</span>
                  <span>{months.length ? monthLabel(months[months.length - 1].month, lang) : ""}</span>
                </div>
              </figure>
            ) : null}

            {card.outliers.length ? (
              <div>
                <h4>{strings.chOutliersTitle}</h4>
                <ul className="list-plain">
                  {card.outliers.map((o) => (
                    <li key={o.videoId}>
                      <a
                        className="outlier-link"
                        href={`https://www.youtube.com/watch?v=${o.videoId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {o.title}
                      </a>
                      <span className="v">{fmt(o.views, lang)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {card.similarChannels?.length ? (
              <div>
                <h4>{strings.chSimilarTitle}</h4>
                <ul className="list-plain sim-list">
                  {card.similarChannels.map((c) => (
                    <li key={c.channelId}>
                      <a
                        className="outlier-link"
                        href={`https://www.youtube.com/channel/${c.channelId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {c.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {card.dataGaps.length ? <p className="tool-status">{strings.chDataGaps}</p> : null}

            <p className="tool-status">
              <button type="button" className="quiet-link" onClick={() => { setCard(null); setState("idle"); setStatus(null); }}>
                {strings.chAnalyzeAnother}
              </button>
            </p>
          </div>
        ) : null}
      </div>
    </section>
  );
}

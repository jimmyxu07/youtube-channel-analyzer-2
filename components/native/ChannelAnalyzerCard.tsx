"use client";

import { useEffect, useRef, useState } from "react";
import type { UiStrings } from "../../lib/ui-strings";
import { LimitCard, OfferCard, type PaywallOffer } from "../Paywall";

export type ChannelStrings = UiStrings["analyzer"];

type AnalyzeOk = {
  channel_id: string;
  title: string;
  avatar_url: string | null;
  subscribers: number | null;
  total_views: number | null;
  growth_rate_30d: number | null;
  avg_views_per_video: number | null;
  engagement_rate: number | null;
  upload_cadence_days: number | null;
  outlier_videos: { id: string; title: string; views: number }[];
  similar_channels: { id: string; title: string; subscribers: number | null }[];
  earnings: { monthly_usd: [number, number]; yearly_usd: [number, number]; unofficial: boolean };
  data_source: string;
  fetched_at: string;
};

const nf = new Intl.NumberFormat("en-US");
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

function fmt(n: number | null): string {
  return n === null || n === undefined ? "—" : nf.format(Math.round(n));
}
function pct(n: number | null): string {
  return n === null || n === undefined ? "—" : `${n > 0 ? "+" : ""}${n.toFixed(1)}%`;
}

// Log-scale bars: a 500-subscriber channel and MrBeast both read on one scale.
function logW(value: number | null, cap: number): string {
  if (value === null || value === undefined || value <= 0) return "0%";
  const v = Math.min(Math.log10(1 + value) / Math.log10(1 + cap), 1);
  return `${Math.max(Math.round(v * 100), 2)}%`;
}
function linW(value: number | null, cap: number): string {
  if (value === null || value === undefined || value <= 0) return "0%";
  return `${Math.max(Math.round(Math.min(value / cap, 1) * 100), 2)}%`;
}

// The pricing contract's entry offer: Pro monthly, straight to its checkout.
export const ENTRY_OFFER: PaywallOffer = {
  id: "pro-monthly",
  tierId: "pro",
  button: "Get Pro — $9/month",
  terms: "Then $9/month. Cancel anytime.",
  href: "/api/pay/checkout?plan=pro",
};

export default function ChannelAnalyzerCard({ s }: { s: ChannelStrings }) {
  const [channel, setChannel] = useState("");
  const [views, setViews] = useState("");
  const [rpm, setRpm] = useState("");
  const [state, setState] = useState<"idle" | "working" | "done" | "error">("idle");
  const [stage, setStage] = useState(s.stageResolving);
  const [progress, setProgress] = useState(0);
  const [card, setCard] = useState<AnalyzeOk | null>(null);
  const [error, setError] = useState<{ code: string; detail: string } | null>(null);
  const [quota, setQuota] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const viewsRef = useRef<HTMLInputElement | null>(null);
  const rpmRef = useRef<HTMLInputElement | null>(null);

  const ready = channel.trim().length > 3;

  // A visitor may type before React hydrates: the controlled value would wipe
  // it, so on mount take whatever is already in the box.
  useEffect(() => {
    const el = inputRef.current;
    if (el && el.value.trim().length > 3) setChannel(el.value);
  }, []);

  // Ask the Worker once whether the YouTube Data API key is connected, so a
  // not-connected visitor never fires a request that can only fail.
  const [notConnected, setNotConnected] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch("/api/analyze")
      .then((r) => (r.ok ? r.json() : { connected: true }))
      .then((j: { connected?: boolean }) => {
        if (alive && j.connected === false) setNotConnected(true);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  async function run() {
    // Uncontrolled input: read the box, so text typed before hydration still runs.
    const value = (inputRef.current?.value ?? channel).trim();
    if (!value || value.length <= 3) {
      inputRef.current?.focus();
      return;
    }
    if (notConnected) {
      setState("error");
      setCard(null);
      setError({ code: "youtube_data_api_not_connected", detail: s.notConnectedNote });
      return;
    }
    setState("working");
    setError(null);
    setQuota(null);
    setCard(null);
    setProgress(15);
    setStage(s.stageResolving);
    const timer = setInterval(() => setProgress((p) => Math.min(p + 7, 90)), 400);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: value }),
      });
      clearInterval(timer);
      const body = await res.json();
      // Contract shape is a top-level string `error`; tolerate an object shape too.
      const code = typeof body.error === "string" ? body.error : (body.error?.code ?? body.error ?? "error");
      const detailMsg = body.detail ?? (typeof body.error === "object" ? body.error?.detail : undefined) ?? s.somethingWrong;
      if (res.ok) {
        setProgress(100);
        setStage(s.stageDone);
        setCard(body as AnalyzeOk);
        setState("done");
      } else if (res.status === 429) {
        setQuota(body.resets_at ?? "");
        setError({ code, detail: `${s.quotaLine} ${body.resets_at ?? ""}`.trim() });
        setState("error");
      } else {
        setError({
          code,
          detail:
            code === "invalid_channel"
              ? s.invalidChannel
              : code === "channel_not_found"
                ? s.channelNotFound
                : code === "youtube_data_api_not_connected"
                  ? s.notConnectedNote
                  : detailMsg,
        });
        setState("error");
      }
    } catch {
      clearInterval(timer);
      setError({ code: "network", detail: s.somethingWrong });
      setState("error");
    }
  }

  const busy = state === "working";

  return (
    <div className="tool-card" data-tool="channel-health-card" data-capability="channel-health-card" data-operation="analyze-channel" data-state={state}>
      <h2 className="tool-title">{s.cardTitle}</h2>
      <p className="tool-hint">{s.cardHint}</p>
      <div className="field">
        <label htmlFor="channel-input">{s.fieldLabel}</label>
        <input
          id="channel-input"
          className="input"
          data-tool-input="channel"
          type="text"
          defaultValue=""
          placeholder={s.fieldPlaceholder}
          ref={inputRef}
          onChange={(e) => setChannel(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") run();
          }}
          aria-invalid={error?.code === "invalid_channel" || undefined}
          aria-describedby="channel-error"
        />
        <p className="field-status" id="channel-error" role="status">
          {state === "error" && error ? error.detail : ""}
        </p>
      </div>
      <p className="example-line">
        <button
          type="button"
          className="link-btn"
          data-shipsite-example="channel-health-card"
          data-shipsite-example-credit="Example channel: NASA's public YouTube channel (youtube.com/@NASA)"
          onClick={() => {
            const el = inputRef.current;
            if (el) {
              el.value = "@NASA";
              el.dispatchEvent(new Event("input", { bubbles: true }));
              setChannel("@NASA");
            }
          }}
        >
          {s.exampleLabel}
        </button>
      </p>
      <button
        type="button"
        className="btn-primary"
        data-cta="analyze"
        data-jtbd-action="analyze-channel"
        aria-disabled={!ready && !busy ? "true" : undefined}
        aria-busy={busy || undefined}
        onClick={run}
      >
        {busy ? s.workingLabel : ready ? s.readyLabel : s.notReadyLabel}
      </button>
      <p className="allowance">{s.allowanceLine}</p>

      {state !== "idle" ? (
        <div className="result" data-tool-output aria-live="polite">
          {busy ? (
            <div className="skel">
              <p className="stage">
                <span aria-hidden="true">◌</span> {stage}
              </p>
              <div
                className="progress"
                role="progressbar"
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={stage}
              >
                <span style={{ width: `${progress}%` }} />
              </div>
              <div className="skel-row" />
              <div className="skel-row" />
              <div className="skel-row" />
              <div className="skel-row" style={{ width: "70%" }} />
            </div>
          ) : null}

          {state === "done" && card ? (
            <div className="card-body result-enter">
              <div className="ch-head">
                {card.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="avatar" src={card.avatar_url} alt="" width={52} height={52} />
                ) : (
                  <div className="avatar" aria-hidden="true" />
                )}
                <div>
                  <div className="ch-name">{card.title}</div>
                  <div className="ch-handle">
                    {fmt(card.subscribers)} · {card.data_source}
                  </div>
                </div>
              </div>
              <div className="vital">
                <span className="lbl">{s.vitalLabels.subscribers}</span>
                <span className="vitals-bar">
                  <span style={{ ["--w" as string]: logW(card.subscribers, 1e8) }} />
                </span>
                <span className="num">{fmt(card.subscribers)}</span>
              </div>
              <div className="vital">
                <span className="lbl">{s.vitalLabels.totalViews}</span>
                <span className="vitals-bar">
                  <span style={{ ["--w" as string]: logW(card.total_views, 5e10) }} />
                </span>
                <span className="num">{fmt(card.total_views)}</span>
              </div>
              <div className="vital">
                <span className="lbl">{s.vitalLabels.growth}</span>
                <span className="vitals-bar">
                  <span style={{ ["--w" as string]: linW(card.growth_rate_30d, 8) }} />
                </span>
                <span className="num">{pct(card.growth_rate_30d)}</span>
              </div>
              <div className="vital">
                <span className="lbl">{s.vitalLabels.engagement}</span>
                <span className="vitals-bar">
                  <span style={{ ["--w" as string]: linW(card.engagement_rate, 12) }} />
                </span>
                <span className="num">{card.engagement_rate === null ? "—" : `${card.engagement_rate.toFixed(1)}%`}</span>
              </div>
              <div className="vital">
                <span className="lbl">{s.vitalLabels.cadence}</span>
                <span className="vitals-bar">
                  <span style={{ ["--w" as string]: linW(card.upload_cadence_days, 14) }} />
                </span>
                <span className="num">
                  {card.upload_cadence_days === null ? "—" : `${card.upload_cadence_days.toFixed(1)} ${s.cadenceUnit}`}
                </span>
              </div>
              <div className="vital">
                <span className="lbl">{s.vitalLabels.avgViews}</span>
                <span className="vitals-bar">
                  <span style={{ ["--w" as string]: logW(card.avg_views_per_video, 2e7) }} />
                </span>
                <span className="num">{fmt(card.avg_views_per_video)}</span>
              </div>

              {card.outlier_videos.length > 0 ? (
                <div className="outliers">
                  <h3>{s.outliersTitle}</h3>
                  <ul>
                    {card.outlier_videos.slice(0, 3).map((v) => (
                      <li key={v.id}>
                        <span className="outlier-title">{v.title}</span>
                        <span className="num">{fmt(v.views)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {card.similar_channels.length > 0 ? (
                <div className="similar">
                  <h3>{s.similarTitle}</h3>
                  <ul>
                    {card.similar_channels.slice(0, 3).map((c) => (
                      <li key={c.id}>
                        <span>{c.title}</span>
                        <span className="num">{fmt(c.subscribers)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <p className="earn">
                <span>{s.earningsLabel}</span>
                <span className="range-num">
                  {usd.format(card.earnings.monthly_usd[0])} – {usd.format(card.earnings.monthly_usd[1])}
                </span>
                <span className="tag">{s.unofficialTag}</span>
              </p>

              <OfferCard
                offer={ENTRY_OFFER}
                title={s.offerTitle}
                bullets={s.offerBullets}
                moment="result"
                workaround={s.limitCardTitle === "" ? null : undefined}
              />
            </div>
          ) : null}

          {state === "error" ? (
            <div className="error-state">
              <p className="error-line">{error?.detail}</p>
              {error?.code === "quota_exceeded" ? (
                <LimitCard
                  offer={ENTRY_OFFER}
                  title={s.limitCardTitle}
                  limit={{ free: 2, paid: 500, unit: s.unitLabel }}
                  freeLabel={s.freeLabel}
                  paidLabel={s.paidLabel}
                  workaround={s.limitWorkaround}
                  lang="en"
                />
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

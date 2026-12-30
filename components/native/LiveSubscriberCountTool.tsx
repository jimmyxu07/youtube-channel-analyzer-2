"use client";

// Live YouTube subscriber count — POST /api/live-subscriber-count answers with
// a channel's public subscriber count and the tool re-checks it on the chosen
// interval until the visitor pauses. The first check of a channel costs one
// free analysis; refreshes of the same channel are free (backend/api.mjs).
// DOM contract: data-capability="live-subscriber-count" data-operation="tool-spec",
// data-tool-input="source", .capability-actions button.primary, data-tool-output
// carrying data-state="live" while the count refreshes, data-tool-blocker on
// the error state. The primary button toggles Watch live / Pause (P9).
// Every word comes from the strings prop (lib/ui-strings), never inline.

import { useCallback, useEffect, useRef, useState } from "react";
import { formatMessage, formatNumber, type UiStrings } from "@/lib/ui-strings";
import { taskAttempt, track } from "@/lib/track";

type LiveCount = {
  channel_id: string;
  title: string;
  subscribers?: number;
  hidden?: boolean;
  total_views?: number;
  video_count?: number;
  avatar?: string;
  fetched_at: string;
  counted?: boolean;
};

type LiveResponse = LiveCount & {
  ok?: boolean;
  error?: { code?: string; detail?: string };
};

function clockTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function big(n?: number): string {
  return formatNumber(Math.round(n ?? 0), "en");
}

export default function LiveSubscriberCountTool({ strings }: { strings: UiStrings }) {
  const [source, setSource] = useState("");
  const [intervalSec, setIntervalSec] = useState(10);
  const [state, setState] = useState<"idle" | "working" | "live" | "paused" | "error">("idle");
  const [status, setStatus] = useState<string | null>(null);
  const [result, setResult] = useState<LiveCount | null>(null);
  const timerRef = useRef<number | null>(null);
  // The channel being watched: an edit to the input must not retarget a
  // running watcher mid-refresh.
  const watchedRef = useRef<string>("");

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => stopTimer, [stopTimer]);

  // One background re-check. Refreshes of the same channel are free
  // server-side and are not new submissions, so they raise no task events.
  const recheck = useCallback(async () => {
    try {
      const res = await fetch("/api/live-subscriber-count", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ source: watchedRef.current }),
      });
      const data = (await res.json().catch(() => null)) as LiveResponse | null;
      const code = data?.error?.code ?? "";
      if (res.ok && data && data.ok !== false && typeof data.fetched_at === "string") {
        setResult(data);
        setStatus(null);
        setState("live");
        return;
      }
      if (code === "quota_exceeded" || code === "site_daily_cap" || code === "login_required" || code === "limit_reached") {
        // The meters have done their job for today: stop polling instead of
        // hammering, keep the last count on screen, say what happened.
        stopTimer();
        setState("paused");
        setStatus(code === "limit_reached" ? (data?.error?.detail ?? strings.lcQuotaLine) : strings.lcQuotaLine);
      } else {
        // A missed beat keeps the watch running; the line says what happened.
        setStatus(data?.error?.detail ?? strings.lcErrorNetwork);
      }
    } catch {
      setStatus(strings.lcErrorNetwork);
    }
  }, [stopTimer, strings]);

  const startTimer = useCallback(
    (seconds: number) => {
      stopTimer();
      timerRef.current = window.setInterval(() => void recheck(), seconds * 1000);
    },
    [recheck, stopTimer],
  );

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (state === "live") {
      // Watching → Pause: stop the auto-refresh, keep the count on screen.
      stopTimer();
      setState("paused");
      setStatus(strings.lcPausedLine);
      return;
    }
    if (state === "paused") {
      setState("live");
      setStatus(null);
      startTimer(intervalSec);
      return;
    }
    const attempt = taskAttempt("live-subscriber-count");
    track("task_start", { tool: "live-subscriber-count", attempt_id: attempt.id, retry: attempt.retry || undefined });
    const sourceValue = source.trim();
    if (!sourceValue) {
      track("task_error", { tool: "live-subscriber-count", attempt_id: attempt.id, reason: "invalid_input" });
      setState("error");
      setResult(null);
      setStatus(strings.lcStartWaiting);
      return;
    }
    stopTimer();
    watchedRef.current = sourceValue;
    setState("working");
    setStatus(formatMessage(strings.lcWorkingLine, { source: sourceValue }));
    try {
      const res = await fetch("/api/live-subscriber-count", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ source: sourceValue }),
      });
      const data = (await res.json().catch(() => null)) as LiveResponse | null;
      const code = data?.error?.code ?? "";
      if (res.ok && data && data.ok !== false && typeof data.fetched_at === "string") {
        setResult(data);
        setState("live");
        setStatus(null);
        track("task_complete", { tool: "live-subscriber-count", attempt_id: attempt.id });
        startTimer(intervalSec);
        return;
      }
      track("task_error", { tool: "live-subscriber-count", attempt_id: attempt.id, reason: code || "live_count_failed" });
      setState("error");
      setResult(null);
      if (code === "quota_exceeded" || code === "site_daily_cap" || code === "login_required") {
        setStatus(strings.lcQuotaLine);
      } else if (code === "channel_not_found" || code === "invalid_source") {
        setStatus(data?.error?.detail ?? strings.lcNotFound);
      } else {
        setStatus(data?.error?.detail ?? strings.lcErrorNetwork);
      }
    } catch {
      track("task_error", { tool: "live-subscriber-count", attempt_id: attempt.id, reason: "network_error" });
      setState("error");
      setResult(null);
      setStatus(strings.lcErrorNetwork);
    }
  }

  function changeInterval(event: React.ChangeEvent<HTMLSelectElement>) {
    const seconds = Number(event.target.value);
    setIntervalSec(seconds);
    if (state === "live") startTimer(seconds);
  }

  const ready = source.trim().length > 0;
  const watching = state === "live" || state === "paused";
  const buttonLabel =
    watching ? strings.lcStop : ready || state === "working" ? strings.lcStartReady : strings.lcStartWaiting;

  return (
    <section
      className="tool-card"
      data-capability="live-subscriber-count"
      data-operation="tool-spec"
      data-state={watching ? "success" : state}
      data-tool-blocker={state === "error" ? "invalid_input" : undefined}
      aria-label={strings.lcCardLabel}
    >
      <div className="tool-grid">
        <form noValidate onSubmit={submit}>
          <label className="field-label" htmlFor="lc-source">
            {strings.lcSourceLabel}
          </label>
          <input
            id="lc-source"
            className="input"
            type="text"
            name="source"
            inputMode="url"
            data-tool-input="source"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder={strings.lcSourcePlaceholder}
            autoComplete="off"
          />
          <p className="estimate-note">{strings.lcSourceHelper}</p>
          <div className="capability-actions">
            <button
              type="submit"
              className="btn btn-primary primary"
              data-jtbd-action="watch-live-count"
              aria-disabled={!ready || undefined}
              aria-busy={state === "working" || undefined}
              aria-pressed={state === "live" || undefined}
              onClick={(e) => {
                if (state === "idle" && !ready) {
                  e.preventDefault();
                  setState("error");
                  setStatus(strings.lcStartWaiting);
                }
              }}
            >
              {buttonLabel}
            </button>
          </div>
        </form>

        <div
          className="lc-out"
          data-tool-output
          data-state={state === "live" ? "live" : state === "paused" ? "paused" : state === "working" ? "working" : state === "error" ? "error" : undefined}
        >
          {status ? (
            <p className="tool-status" data-kind={state === "error" ? "error" : "hint"} role="status">
              {status}
            </p>
          ) : null}
          {result ? (
            <div className="live-card" data-state="result">
              <div className="lc-head">
                {result.avatar ? <img src={result.avatar} alt="" width={56} height={56} className="lc-avatar" /> : null}
                <div>
                  <strong className="lc-title">{result.title}</strong>
                  <p className="lc-updated">
                    <time dateTime={result.fetched_at}>
                      {formatMessage(strings.lcUpdatedLine, { time: clockTime(result.fetched_at) })}
                    </time>
                  </p>
                </div>
              </div>
              {result.hidden ? (
                <p className="lc-hidden">{strings.lcHiddenLine}</p>
              ) : (
                <div className="lc-count">
                  <strong>{big(result.subscribers)}</strong>
                  <span>{strings.lcSubscribersLabel}</span>
                </div>
              )}
              <div className="lc-stats">
                <div>
                  <span>{strings.lcTotalViewsLabel}</span>
                  <strong>{big(result.total_views)}</strong>
                </div>
                <div>
                  <span>{strings.lcVideosLabel}</span>
                  <strong>{big(result.video_count)}</strong>
                </div>
              </div>
              <div className="lc-refresh">
                <label className="field-label" htmlFor="lc-interval">
                  {strings.lcRefreshLabel}
                </label>
                <select
                  id="lc-interval"
                  className="select"
                  name="interval"
                  data-tool-input="interval"
                  value={String(intervalSec)}
                  onChange={changeInterval}
                >
                  <option value="10">{strings.lcRefresh10s}</option>
                  <option value="30">{strings.lcRefresh30s}</option>
                  <option value="60">{strings.lcRefresh60s}</option>
                </select>
              </div>
              <p className="tool-status">
                <a className="quiet-link" href="/">
                  {strings.lcAnalyzeCta}
                </a>
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

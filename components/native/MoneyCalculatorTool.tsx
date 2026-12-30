"use client";

// YouTube money calculator — typed views + RPM compute in-browser; a pasted
// channel link estimates server-side (POST /api/estimate).
// DOM contract: data-capability="money-calculator" data-operation="tool-spec",
// data-tool-input="monthlyviews", data-tool-input="rpm",
// .capability-actions button.primary, data-tool-output,
// data-tool-blocker on the error state.
// Every word comes from the strings prop (lib/ui-strings), never inline.

import { useState } from "react";
import { formatMessage, formatNumber, type UiStrings } from "@/lib/ui-strings";
import { taskAttempt, track } from "@/lib/track";

type Estimate = {
  monthly_low: number;
  monthly_high: number;
  yearly_low: number;
  yearly_high: number;
  rpm_basis: string;
  label: string;
  basis?: {
    kind: string;
    title: string;
    monthly_views: number;
    lifetime_views?: number;
    published?: string;
    source?: string;
  } | null;
};

// "1 Mar 2024" for the video basis line; falls back to the raw date.
function formatDate(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso.slice(0, 10)
    : d.toLocaleDateString("en", { year: "numeric", month: "short", day: "numeric" });
}

function money(n: number): string {
  return "$" + formatNumber(Math.round(n), "en");
}

// Standard CSV for the estimate: the visitor's own numbers plus the RPM basis
// and the unofficial-estimate label, so the result travels with the plan.
function estimateCsv(est: Estimate, views: number): string {
  const cell = (v: string | number): string => {
    const s = String(v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const rows: (string | number)[][] = [
    ["metric", "value"],
    ["monthly_views", views],
    ["monthly_low_usd", Math.round(est.monthly_low)],
    ["monthly_high_usd", Math.round(est.monthly_high)],
    ["yearly_low_usd", Math.round(est.yearly_low)],
    ["yearly_high_usd", Math.round(est.yearly_high)],
    ["rpm_basis", est.rpm_basis],
    ["label", est.label],
    ["estimate_type", "unofficial estimate"],
    ...(est.basis
      ? [
          ["basis_kind", est.basis.kind],
          ["basis_title", est.basis.title],
          ["basis_monthly_views", Math.round(est.basis.monthly_views)],
        ]
      : []),
  ];
  return rows.map((row) => row.map(cell).join(",")).join("\r\n");
}

export default function MoneyCalculatorTool({ strings }: { strings: UiStrings }) {
  const [views, setViews] = useState("500000");
  const [link, setLink] = useState("");
  const [rpm, setRpm] = useState("4");
  const [state, setState] = useState<"idle" | "working" | "success" | "error">("idle");
  const [status, setStatus] = useState<string | null>(null);
  const [result, setResult] = useState<Estimate | null>(null);
  const [entered, setEntered] = useState<number | null>(null);

  async function run(event: React.FormEvent) {
    event.preventDefault();
    const attempt = taskAttempt("money-calculator");
    track("task_start", { tool: "money-calculator", attempt_id: attempt.id, retry: attempt.retry || undefined });
    const linkValue = link.trim();
    const usingLink = linkValue.length > 0;
    const parsed = Number(views.replace(/[,\s]/g, ""));
    if (!usingLink && (!views.trim() || !Number.isFinite(parsed))) {
      track("task_error", { tool: "money-calculator", attempt_id: attempt.id, reason: "invalid_input" });
      setState("error");
      setResult(null);
      setStatus(strings.mcEmptyInput);
      return;
    }
    if (!usingLink && parsed < 0) {
      track("task_error", { tool: "money-calculator", attempt_id: attempt.id, reason: "invalid_input" });
      // Input feedback is the tool's answer, not a tool failure: the
      // acceptance contract (calc-negative-rejected) expects the answered
      // state with the hint inside data-tool-output.
      setState("success");
      setResult(null);
      setStatus(strings.mcNegativeViews);
      return;
    }
    // Typed views + a typed RPM compute on the visitor's device (tool spec:
    // execution client, privacy in-browser). An RPM of 0 is a real answer.
    const rpmText = rpm.trim();
    const rpmParsed = Number(rpmText);
    const hasRpm = rpmText.length > 0 && Number.isFinite(rpmParsed);
    if (!usingLink && hasRpm) {
      if (rpmParsed < 0) {
        track("task_error", { tool: "money-calculator", attempt_id: attempt.id, reason: "invalid_input" });
        setState("success");
      setResult(null);
      setStatus(strings.mcNegativeRpm);
      return;
      }
      const monthly = (parsed / 1000) * rpmParsed;
      const est: Estimate = {
        monthly_low: monthly,
        monthly_high: monthly,
        yearly_low: monthly * 12,
        yearly_high: monthly * 12,
        rpm_basis: formatMessage(strings.mcRpmUsedLine, { rpm: String(rpmParsed) }),
        label: strings.mcUnofficial,
        basis: null,
      };
      setResult(est);
      setEntered(parsed);
      track("task_complete", { tool: "money-calculator", attempt_id: attempt.id });
      setState("success");
      return;
    }
    setState("working");
    setStatus(null);
    try {
      const res = await fetch("/api/estimate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(usingLink ? { link: linkValue } : { monthly_views: parsed }),
      });
      const data = await res.json().catch(() => null);
      // The Worker wraps the payload as { ok, estimate: {...} } — unwrap it
      // (backend/api.mjs /api/estimate).
      const est =
        data && typeof data === "object" && "estimate" in data
          ? (data.estimate as Estimate)
          : (data as Estimate | null);
      if (res.ok && est && typeof est.monthly_low === "number") {
        setResult(est);
        setEntered(Math.round(est.basis?.monthly_views ?? parsed));
        track("task_complete", { tool: "money-calculator", attempt_id: attempt.id });
        setState("success");
        return;
      }
      track("task_error", { tool: "money-calculator", attempt_id: attempt.id, reason: data?.error?.code ?? "estimate_failed" });
      setState("error");
      setResult(null);
      setStatus(
        data?.error?.code === "quota_exceeded"
          ? strings.mcQuotaLine
          : usingLink
            ? data?.error?.code === "channel_not_found" || res.status === 404
              ? strings.mcLinkNotFound
              : strings.mcLinkUnreadable
            : res.status === 400
              ? strings.mcInvalidValue
              : strings.mcErrorNetwork,
      );
    } catch {
      track("task_error", { tool: "money-calculator", attempt_id: attempt.id, reason: "network_error" });
      setState("error");
      setResult(null);
      setStatus(strings.mcErrorNetwork);
    }
  }

  const ready = link.trim().length > 0 || views.trim().length > 0;

  return (
    <section
      className="tool-card"
      data-capability="money-calculator"
      data-operation="tool-spec"
      data-state={state}
      data-tool-blocker={state === "error" ? "invalid_input" : undefined}
      aria-label={strings.mcCardLabel}
    >
      <div className="mc-grid">
        <form noValidate onSubmit={run}>
          <label className="field-label" htmlFor="money-link">
            {strings.mcLinkLabel}
          </label>
          <input
            id="money-link"
            className="input"
            type="text"
            inputMode="url"
            data-tool-input="link"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder={strings.mcLinkPlaceholder}
            autoComplete="off"
          />
          <p className="estimate-note">{strings.mcLinkHelper}</p>
          <label className="field-label" htmlFor="money-views">
            {strings.mcViewsLabel}
          </label>
          <input
            id="money-views"
            className="input"
            type="number"
            min={0}
            inputMode="numeric"
            data-tool-input="monthlyviews"
            value={views}
            onChange={(e) => setViews(e.target.value)}
            placeholder={strings.mcViewsPlaceholder}
            autoComplete="off"
          />
          <label className="field-label" htmlFor="money-rpm">
            {strings.mcRpmInputLabel}
          </label>
          <input
            id="money-rpm"
            className="input"
            type="number"
            min={0}
            step="any"
            inputMode="decimal"
            data-tool-input="rpm"
            value={rpm}
            onChange={(e) => setRpm(e.target.value)}
            placeholder={strings.mcRpmPlaceholder}
            autoComplete="off"
          />
          <div className="capability-actions">
            <button
              type="submit"
              className="btn btn-primary primary"
              data-jtbd-action="estimate-earnings"
              data-ready={ready ? undefined : "false"}
              aria-busy={state === "working" || undefined}
              onClick={(e) => {
                if (!ready) {
                  e.preventDefault();
                  setState("error");
                  setStatus(strings.mcEmptyInput);
                }
              }}
            >
              {state === "working" ? strings.mcStartWorking : ready ? strings.mcStartReady : strings.mcStartWaiting}
            </button>
          </div>
        </form>

        <div className="mc-out" data-tool-output>
          {status ? (
            <p className="tool-status" data-kind={state === "error" ? "error" : "hint"} role="status">
              {status}
            </p>
          ) : null}
          {result ? (
            <div className="estimate-card" data-state="result">
              <div className="est-block">
                <h4>{strings.chEstimate}</h4>
                <div className="est-figures">
                  <div>
                    <strong>
                      {result.monthly_low === result.monthly_high
                        ? money(result.monthly_low)
                        : `${money(result.monthly_low)} – ${money(result.monthly_high)}`}
                    </strong>
                    {" "}
                    <span className="est-unit">{strings.mcPerMonth}</span>
                  </div>
                  <div>
                    <strong>
                      {result.yearly_low === result.yearly_high
                        ? money(result.yearly_low)
                        : `${money(result.yearly_low)} – ${money(result.yearly_high)}`}
                    </strong>
                    {" "}
                    <span className="est-unit">{strings.mcPerYear}</span>
                  </div>
                </div>
                <p className="estimate-note">
                  {result.basis
                    ? result.basis.kind === "video"
                      ? formatMessage(strings.mcBasisVideoLine, {
                          title: result.basis.title,
                          views: formatNumber(Math.round(result.basis.lifetime_views ?? 0), "en"),
                          date: formatDate(result.basis.published),
                          monthly: formatNumber(Math.round(result.basis.monthly_views), "en"),
                        })
                      : formatMessage(strings.mcBasisChannelLine, {
                          title: result.basis.title,
                          views: formatNumber(Math.round(result.basis.monthly_views), "en"),
                          source:
                            result.basis.source === "rss_fallback" ? strings.mcSourceRss : strings.mcSourceApi,
                        })
                    : formatMessage(strings.mcViewsLine, { views: formatNumber(entered ?? 0, "en") })}
                </p>
                <p className="estimate-note">{result.rpm_basis}</p>
                <p className="estimate-note">{result.label}</p>
                <p className="tool-status">
                  <a
                    className="quiet-link"
                    data-shipsite-export="csv"
                    href={`data:text/csv;charset=utf-8,${encodeURIComponent(estimateCsv(result, entered ?? 0))}`}
                    download="youtube-money-estimate.csv"
                    onClick={() => track("export", { format: "csv", tool: "money-calculator" })}
                  >
                    {strings.mcDownloadCsv}
                  </a>
                </p>
                <p className="tool-status">
                  <a className="quiet-link" href="/">
                    {strings.mcAnalyzeCta}
                  </a>
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

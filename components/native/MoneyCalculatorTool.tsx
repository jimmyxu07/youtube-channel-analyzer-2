"use client";

// YouTube money calculator — the typed calculator from the tool spec: monthly
// views, a niche, a Shorts share. Computed entirely in the browser (spec:
// execution client, privacy in-browser — the RPM bands are constants below).
// DOM contract: data-capability="money-calculator" data-operation="tool-spec",
// data-tool-input="views" | "category" | "shorts",
// .capability-actions button.primary, data-tool-output,
// data-tool-blocker on the error state.
// Every word comes from the strings prop (lib/ui-strings), never inline.
// The Shorts-share waffle ports the flipping-cell proportion chart pattern
// (MIT-licensed reference in the plan's board): each square is 1% of the
// month's views and flips its colour diagonally as the share changes.

import { useRef, useState } from "react";
import { formatMessage, formatNumber, type UiStrings } from "@/lib/ui-strings";
import { taskAttempt, track } from "@/lib/track";

// Long-form RPM bands per niche, USD per 1,000 views — the public creator
// ranges the tool spec states. Shorts views monetise far below long-form:
// the estimate uses $0.25–$2 per 1,000 Shorts views.
const RPM_BANDS: Record<string, { low: number; high: number }> = {
  entertainment: { low: 1, high: 4 },
  tech: { low: 3, high: 8 },
  finance: { low: 8, high: 20 },
};
const SHORTS_BAND = { low: 0.25, high: 2 };

type Triple = { views: number; category: string; shortsPct: number };
type Parsed = { ok: true; triple: Triple } | { ok: false; which: "views" | "shorts" };

function parseInputs(viewsText: string, category: string, shortsText: string): Parsed {
  const views = Number(viewsText.replace(/[,\s]/g, ""));
  if (!viewsText.trim() || !Number.isFinite(views) || views <= 0) return { ok: false, which: "views" };
  const shortsPct = Number(shortsText);
  if (!shortsText.trim() || !Number.isFinite(shortsPct) || shortsPct < 0 || shortsPct > 100)
    return { ok: false, which: "shorts" };
  return { ok: true, triple: { views, category, shortsPct } };
}

function compute(t: Triple) {
  const band = RPM_BANDS[t.category] ?? RPM_BANDS.tech;
  const longViews = (t.views * (100 - t.shortsPct)) / 100;
  const shortsViews = (t.views * t.shortsPct) / 100;
  const monthlyLow = (longViews / 1000) * band.low + (shortsViews / 1000) * SHORTS_BAND.low;
  const monthlyHigh = (longViews / 1000) * band.high + (shortsViews / 1000) * SHORTS_BAND.high;
  return {
    ...t,
    band,
    longViews,
    shortsViews,
    monthlyLow,
    monthlyHigh,
    yearlyLow: monthlyLow * 12,
    yearlyHigh: monthlyHigh * 12,
  };
}

type Computed = ReturnType<typeof compute>;

function money(n: number): string {
  return "$" + formatNumber(Math.round(n), "en");
}

function range(low: number, high: number): string {
  return low === high ? money(low) : `${money(low)} – ${money(high)}`;
}

// CSV of the visitor's own numbers plus the bands and the estimate label, so
// the result travels with its method.
function estimateCsv(r: Computed): string {
  const cell = (v: string | number): string => {
    const s = String(v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const rows: (string | number)[][] = [
    ["metric", "value"],
    ["monthly_views", r.views],
    ["category", r.category],
    ["shorts_share_pct", r.shortsPct],
    ["long_form_views", Math.round(r.longViews)],
    ["shorts_views", Math.round(r.shortsViews)],
    ["monthly_low_usd", Math.round(r.monthlyLow)],
    ["monthly_high_usd", Math.round(r.monthlyHigh)],
    ["yearly_low_usd", Math.round(r.yearlyLow)],
    ["yearly_high_usd", Math.round(r.yearlyHigh)],
    ["long_form_rpm_band", `${r.band.low}-${r.band.high}`],
    ["shorts_rpm_band", `${SHORTS_BAND.low}-${SHORTS_BAND.high}`],
    ["estimate_type", "unofficial estimate"],
  ];
  return rows.map((row) => row.map(cell).join(",")).join("\r\n");
}

// The Shorts share as a 10×10 waffle: one square is 1% of the month's views,
// spruce for long-form, stamp for Shorts. Decorative companion — the same
// numbers are stated as text in the method line.
function Waffle({ shortsPct, strings }: { shortsPct: number; strings: UiStrings }) {
  const shortsCells = Math.max(0, Math.min(100, Math.round(shortsPct)));
  return (
    <figure className="waffle" aria-hidden="true">
      <div className="waffle-grid">
        {Array.from({ length: 100 }, (_, i) => {
          const row = Math.floor(i / 10);
          const col = i % 10;
          return (
            <span
              key={i}
              className={i < shortsCells ? "waffle-cell waffle-cell-short" : "waffle-cell"}
              style={{ transitionDelay: `${(row + col) * 6}ms` }}
            />
          );
        })}
      </div>
      <figcaption className="waffle-caption">
        <span className="waffle-title">{strings.mcWaffleTitle}</span>
        <span className="waffle-key waffle-key-long">
          {formatMessage(strings.mcLegendLong, { pct: 100 - shortsCells })}
        </span>
        <span className="waffle-key waffle-key-shorts">
          {formatMessage(strings.mcLegendShorts, { pct: shortsCells })}
        </span>
      </figcaption>
    </figure>
  );
}

export default function MoneyCalculatorTool({ strings }: { strings: UiStrings }) {
  // Every input opens at the first acceptance sample's value: 500,000 views,
  // Tech / education, 0% Shorts — a ready first press.
  const [views, setViews] = useState("500000");
  const [category, setCategory] = useState("tech");
  const [shorts, setShorts] = useState("0");
  const [state, setState] = useState<"idle" | "success" | "error">("idle");
  const [status, setStatus] = useState<string | null>(null);
  // The result keeps the last valid triple; editing the fields while a result
  // is shown recomputes it live, so a changed setting follows immediately.
  const [validated, setValidated] = useState<Triple | null>(null);
  const viewsRef = useRef<HTMLInputElement>(null);
  const shortsRef = useRef<HTMLInputElement>(null);

  const result = validated ? compute(validated) : null;

  function follow(nextViews: string, nextCategory: string, nextShorts: string) {
    if (!validated) return;
    const parsed = parseInputs(nextViews, nextCategory, nextShorts);
    if (parsed.ok) setValidated(parsed.triple);
  }

  function report(kind: "task_start" | "task_complete" | "task_error", attemptId: string, reason?: string) {
    track(kind, { tool: "money-calculator", attempt_id: attemptId, ...(reason ? { reason } : {}) });
  }

  function run(event: React.FormEvent) {
    event.preventDefault();
    const attempt = taskAttempt("money-calculator");
    report("task_start", attempt.id);
    const parsed = parseInputs(views, category, shorts);
    if (!parsed.ok) {
      // Input feedback is the tool's answer: error state beside the field
      // that needs attention, never a dead press.
      report("task_error", attempt.id, "invalid_input");
      setState("error");
      setStatus(parsed.which === "views" ? strings.mcEmptyInput : strings.mcErrorShorts);
      (parsed.which === "views" ? viewsRef : shortsRef).current?.focus();
      return;
    }
    setValidated(parsed.triple);
    setState("success");
    setStatus(null);
    report("task_complete", attempt.id);
  }

  const ready = views.trim().length > 0 && shorts.trim().length > 0;

  function pressNotReady(event: React.MouseEvent) {
    if (ready) return;
    event.preventDefault();
    const parsed = parseInputs(views, category, shorts);
    setState("error");
    setStatus(parsed.ok ? null : parsed.which === "views" ? strings.mcEmptyInput : strings.mcErrorShorts);
    if (!parsed.ok) (parsed.which === "views" ? viewsRef : shortsRef).current?.focus();
  }

  return (
    <section
      className="tool-card"
      data-capability="money-calculator"
      data-operation="tool-spec"
      data-state={state}
      data-shipsite-manual-tasks="true"
      data-tool-blocker={state === "error" ? "invalid_input" : undefined}
      aria-label={strings.mcCardLabel}
    >
      <div className="mc-grid">
        <form noValidate onSubmit={run}>
          <label className="field-label" htmlFor="money-views">
            {strings.mcViewsLabel}
          </label>
          <input
            id="money-views"
            ref={viewsRef}
            className="input"
            type="number"
            min={0}
            inputMode="numeric"
            data-tool-input="views"
            value={views}
            onChange={(e) => {
              setViews(e.target.value);
              follow(e.target.value, category, shorts);
            }}
            placeholder={strings.mcViewsPlaceholder}
            autoComplete="off"
          />
          <label className="field-label" htmlFor="money-category">
            {strings.mcCategoryLabel}
          </label>
          <select
            id="money-category"
            className="input select"
            data-tool-input="category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              follow(views, e.target.value, shorts);
            }}
          >
            <option value="entertainment">{strings.mcCatEntertainment}</option>
            <option value="tech">{strings.mcCatTech}</option>
            <option value="finance">{strings.mcCatFinance}</option>
          </select>
          <label className="field-label" htmlFor="money-shorts">
            {strings.mcShortsLabel}
          </label>
          <input
            id="money-shorts"
            ref={shortsRef}
            className="input input-compact"
            type="number"
            min={0}
            max={100}
            step="1"
            inputMode="numeric"
            data-tool-input="shorts"
            value={shorts}
            onChange={(e) => {
              setShorts(e.target.value);
              follow(views, category, e.target.value);
            }}
            placeholder={strings.mcShortsPlaceholder}
            autoComplete="off"
          />
          <p className="estimate-note">{strings.mcPrivacyLine}</p>
          <div className="capability-actions">
            <button
              type="submit"
              className="btn btn-primary primary"
              data-jtbd-action="estimate-earnings"
              aria-disabled={!ready || undefined}
              onClick={pressNotReady}
            >
              {ready ? strings.mcStartReady : strings.mcStartWaiting}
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
                <p className="est-stamp">{strings.mcUnofficial}</p>
                <h4>{strings.chEstimate}</h4>
                <div className="est-figures">
                  <div>
                    <strong>{range(result.monthlyLow, result.monthlyHigh)}</strong>{" "}
                    <span className="est-unit">{strings.mcPerMonth}</span>
                  </div>
                  <div>
                    <strong>{range(result.yearlyLow, result.yearlyHigh)}</strong>{" "}
                    <span className="est-unit">{strings.mcPerYear}</span>
                  </div>
                </div>
                <p className="estimate-note">
                  {formatMessage(strings.mcViewsLine, { views: formatNumber(result.views, "en") })}
                </p>
                <p className="estimate-note">
                  {formatMessage(strings.mcMethodLong, {
                    long: formatNumber(Math.round(result.longViews), "en"),
                    views: formatNumber(result.views, "en"),
                    low: String(result.band.low),
                    high: String(result.band.high),
                    short: formatNumber(Math.round(result.shortsViews), "en"),
                  })}
                </p>
                <p className="estimate-note">{strings.mcMethodFoot}</p>
                <Waffle shortsPct={result.shortsPct} strings={strings} />
                <p className="tool-status">
                  <a
                    className="quiet-link"
                    data-shipsite-export="csv"
                    href={`data:text/csv;charset=utf-8,${encodeURIComponent(estimateCsv(result))}`}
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

"use client";

// YouTube money calculator — client-run tool, computed in the browser.
// DOM contract: data-capability="money-calculator" data-operation="tool-spec",
// data-tool-input="monthlyviews" and "rpm", .capability-actions button.primary,
// data-tool-output, data-tool-blocker on the error state.
// Every word comes from the strings prop (lib/ui-strings), never inline.

import { useState } from "react";
import { formatMessage, formatNumber, type UiStrings } from "@/lib/ui-strings";
import { taskAttempt, track } from "@/lib/track";

type Rpm = { low: number; high: number };
const RPM: Record<string, Rpm> = {
  low: { low: 1, high: 3 },
  typical: { low: 3, high: 7 },
  high: { low: 7, high: 15 },
};

function money(n: number, lang: string): string {
  return "$" + formatNumber(Math.round(n), lang);
}

export default function MoneyCalculatorTool({ strings }: { strings: UiStrings }) {
  const lang = "en";
  const [views, setViews] = useState("100000");
  const [rpm, setRpm] = useState("typical");
  const [state, setState] = useState<"idle" | "success" | "error">("idle");
  const [status, setStatus] = useState<string | null>(null);
  const [result, setResult] = useState<{ monthly: number; yearly: number; range: Rpm } | null>(null);

  function run(event: React.FormEvent) {
    event.preventDefault();
    const attempt = taskAttempt("money-calculator");
    track("task_start", { tool: "money-calculator", attempt_id: attempt.id, retry: attempt.retry || undefined });
    const parsed = Number(views.replace(/[,\s]/g, ""));
    if (!views.trim() || !Number.isFinite(parsed) || parsed <= 0) {
      track("task_error", { tool: "money-calculator", attempt_id: attempt.id, reason: "invalid_input" });
      setState("error");
      setResult(null);
      setStatus(strings.mcEmptyInput);
      return;
    }
    const range = RPM[rpm] ?? RPM.typical;
    const mid = (range.low + range.high) / 2;
    track("task_complete", { tool: "money-calculator", attempt_id: attempt.id });
    setResult({ monthly: (parsed * mid) / 1000, yearly: (parsed * mid * 12) / 1000, range });
    setState("success");
    setStatus(null);
  }

  const ready = views.trim().length > 0;

  return (
    <section
      className="tool-card"
      data-capability="money-calculator"
      data-operation="tool-spec"
      data-state={state}
      data-tool-blocker={state === "error" ? "invalid_input" : undefined}
      aria-label={strings.mcCardLabel}
    >
      <form noValidate onSubmit={run}>
        <label className="field-label" htmlFor="money-views">
          {strings.mcViewsLabel}
        </label>
        <input
          id="money-views"
          className="input"
          type="number"
          min={1}
          inputMode="numeric"
          data-tool-input="monthlyviews"
          value={views}
          onChange={(e) => setViews(e.target.value)}
          placeholder={strings.mcViewsPlaceholder}
          autoComplete="off"
        />
        <label className="field-label" htmlFor="money-rpm">
          {strings.mcRpmLabel}
        </label>
        <select
          id="money-rpm"
          className="select"
          data-tool-input="rpm"
          value={rpm}
          onChange={(e) => setRpm(e.target.value)}
        >
          <option value="low">{strings.mcRpmLow}</option>
          <option value="typical">{strings.mcRpmTypical}</option>
          <option value="high">{strings.mcRpmHigh}</option>
        </select>
        <div className="capability-actions">
          <button
            type="submit"
            className="btn btn-primary primary"
            data-ready={ready}
            data-jtbd-action="estimate-earnings"
            aria-busy={false}
          >
            {ready ? strings.mcStartReady : strings.mcStartWaiting}
          </button>
        </div>
      </form>

      <div data-tool-output>
        {status ? (
          <p className="tool-status" data-kind="error" role="status">
            {status}
          </p>
        ) : null}
        {result ? (
          <div className="estimate-card" data-state="result">
            <div className="est-block">
              <h4>{strings.chEstimate}</h4>
              <div className="est-figures">
                <div>
                  <strong>{money(result.monthly, lang)}</strong>
                  <span className="est-unit">{strings.mcPerMonth}</span>
                </div>
                <div>
                  <strong>{money(result.yearly, lang)}</strong>
                  <span className="est-unit">{strings.mcPerYear}</span>
                </div>
              </div>
              <p className="estimate-note">{strings.mcUnofficial}</p>
              <p className="estimate-note">
                {formatMessage(strings.mcBasisLine, {
                  low: formatNumber(result.range.low, lang),
                  high: formatNumber(result.range.high, lang),
                })}
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}

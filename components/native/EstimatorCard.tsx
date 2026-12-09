"use client";

import { useMemo, useRef, useState } from "react";
import type { UiStrings } from "../../lib/ui-strings";

export type EstimatorStrings = UiStrings["estimator"];

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export default function EstimatorCard({ s }: { s: EstimatorStrings }) {
  const viewsRef = useRef<HTMLInputElement | null>(null);
  const rpmRef = useRef<HTMLInputElement | null>(null);
  const [views, setViews] = useState("");  const [rpm, setRpm] = useState("");
  const [warned, setWarned] = useState(false);
  const [error, setError] = useState("");

  const viewsNum = Number(views.replace(/[,\s]/g, ""));
  const rpmNum = Number(rpm);
  const viewsValid = views.trim() !== "" && Number.isFinite(viewsNum) && viewsNum > 0;
  const rpmValid = rpm.trim() !== "" && Number.isFinite(rpmNum) && rpmNum >= 0;
  const ready = viewsValid && rpmValid;
  const rpmOutOfRange = ready && (rpmNum < 0.5 || rpmNum > 15);

  const figures = useMemo(() => {
    if (!ready) return null;
    const monthly = (viewsNum / 1000) * rpmNum;
    const lowMonthly = (viewsNum / 1000) * 0.5;
    const highMonthly = (viewsNum / 1000) * 15;
    return { monthly, yearly: monthly * 12, lowYearly: lowMonthly * 12, highYearly: highMonthly * 12 };
  }, [ready, viewsNum, rpmNum]);

  function run() {
    // Read the boxes themselves: text typed before hydration still counts.
    const v = viewsRef.current?.value ?? views;
    const r = rpmRef.current?.value ?? rpm;
    const vn = Number(v.replace(/[,\s]/g, ""));
    const rn = Number(r);
    if (v.trim() === "" || !Number.isFinite(vn) || vn <= 0) {
      setError(v.trim() === "" ? s.missingViews : s.invalidViews);
      return;
    }
    if (r.trim() === "" || !Number.isFinite(rn) || rn < 0) {
      setError(s.invalidRpm);
      return;
    }
    setViews(v);
    setRpm(r);
    setError("");
    setWarned(rn < 0.5 || rn > 15);
  }

  return (
    <div className="tool-card" data-tool="youtube-money-estimate" data-capability="youtube-money-estimate" data-state={figures ? "done" : "idle"}>
      <h2 className="tool-title">{s.cardTitle}</h2>
      <p className="tool-hint">{s.cardHint}</p>
      <div className="est-grid">
        <div className="field">
          <label htmlFor="est-views">{s.viewsLabel}</label>
          <input
            id="est-views"
            className="input"
            type="text"
            inputMode="numeric"
            defaultValue=""
            placeholder={s.viewsPlaceholder}
            aria-invalid={error !== "" || undefined}
            onChange={(e) => {
              setViews(e.target.value);
              setError("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") run();
            }}
          />
        </div>
        <div className="field">
          <label htmlFor="est-rpm">{s.rpmLabel}</label>
          <input
            id="est-rpm"
            className="input"
            type="text"
            inputMode="decimal"
            defaultValue=""
            aria-describedby="est-rpm-hint"
            onChange={(e) => {
              setRpm(e.target.value);
              setWarned(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") run();
            }}
          />
          <p className="field-status" id="est-rpm-hint">
            {s.rpmHint}
          </p>
        </div>
      </div>
      <button
        type="button"
        className="btn-primary"
        data-cta="estimate"
        aria-disabled={!ready ? "true" : undefined}
        onClick={run}
      >
        {ready ? s.readyLabel : s.notReadyLabel}
      </button>
      <p className="field-status" role="status" aria-live="polite">
        {error !== "" ? error : rpmOutOfRange && warned ? s.rpmWarning : ""}
      </p>

      {figures ? (
        <div className="result" data-tool-output aria-live="polite">
          <div className="card-body result-enter">
            <div className="est-figures">
              <div className="est-figure">
                <span className="lbl">{s.monthlyLabel}</span>
                <span className="est-num">{usd.format(figures.monthly)}</span>
              </div>
              <div className="est-figure">
                <span className="lbl">{s.yearlyLabel}</span>
                <span className="est-num">{usd.format(figures.yearly)}</span>
              </div>
            </div>
            <p className="est-band">
              At typical ad rates (0.5–15 USD per 1,000 views) those views earn roughly{" "}
              {usd.format(figures.lowYearly)} – {usd.format(figures.highYearly)} a year.
            </p>
            <p className="tag">{s.unofficialTag}</p>
            <p className="privacy-note">{s.privacyNote}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

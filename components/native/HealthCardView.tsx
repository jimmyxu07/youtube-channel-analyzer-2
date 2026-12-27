// The channel health card's presentation, shared by the live tool
// (ChannelHealthTool.tsx) and the homepage's sample card, so a sample looks
// exactly like a real result. Pure markup: no state, no handlers. Whatever
// action belongs under the card arrives through `footer` (the real tool
// passes its "analyze another channel" button there).
import { formatMessage, formatNumber, type UiStrings } from "@/lib/ui-strings";
import type { ReactNode } from "react";

export type Month = { month: string; views: number | null };
export type Outlier = { videoId: string; title: string; views: number };
export type HealthCard = {
  source: string;
  fetchedAt?: string | null;
  dataGaps: string[];
  title: string | null;
  channelId: string;
  avatar: string | null;
  subscribers: number | null;
  totalViews: number | null;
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

export default function HealthCardView({ card, strings, footer }: { card: HealthCard; strings: UiStrings; footer?: ReactNode }) {
  const lang = "en";
  const months = card.monthlyViews ?? [];
  const monthValues = months.map((m) => m.views).filter((v): v is number => v != null && v > 0);
  const maxViews = monthValues.length ? Math.max(...monthValues) : 0;
  return (
    <div className="health-card" data-state="result">
      <header className="card-head">
        <div className="card-title-row">
          {card.avatar ? <img src={card.avatar} alt="" /> : null}
          <h3>{card.title ?? strings.chCardLabel}</h3>
        </div>
        {card.subscribersText ? <p className="sub-line">{card.subscribersText}</p> : null}
        {card.fetchedAt ? (
          <p className="card-stamp">
            {formatMessage(strings.chFetchedStamp, {
              time: new Intl.DateTimeFormat("en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
                timeZone: "UTC",
              }).format(new Date(card.fetchedAt)),
            })}
          </p>
        ) : null}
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
          <dd>{card.totalViews != null ? fmt(card.totalViews, lang) : "—"}</dd>
        </div>
        <div className="vital">
          <dt>{strings.chAvgViews}</dt>
          <dd>{card.avgViewsPerVideo != null ? fmt(card.avgViewsPerVideo, lang) : "—"}</dd>
        </div>
      </dl>
      {card.earningsEstimate ? (
        <div className="est-block">
          <h4>{strings.chEstimate}</h4>
          <div className="estimate-card">
            <div className="est-figures">
              <strong>
                {money(card.earningsEstimate.monthlyLow, lang)}–{money(card.earningsEstimate.monthlyHigh, lang)}
                {" "}
                <span className="est-unit">{strings.chEstimateMonthly}</span>
              </strong>
              <strong>
                {money(card.earningsEstimate.yearlyLow, lang)}–{money(card.earningsEstimate.yearlyHigh, lang)}
                {" "}
                <span className="est-unit">{strings.chEstimateYearly}</span>
              </strong>
            </div>
            <p className="estimate-note">{strings.chUnofficial}</p>
          </div>
        </div>
      ) : null}
      {months.length ? (
        <figure className="growth-figure">
          <figcaption>{strings.chGrowthTitle}</figcaption>
          <div
            className="months-chart"
            role="img"
            aria-label={formatMessage(strings.chGrowthAlt, { count: monthValues.length })}
          >
            {months.map((m) => (
              <div
                key={m.month}
                className="bar"
                data-empty={m.views == null || m.views <= 0 ? "true" : "false"}
                style={{ height: `${m.views && m.views > 0 ? Math.max(4, Math.round((m.views / maxViews) * 100)) : 4}%` }}
              />
            ))}
          </div>
          <div className="chart-axis" aria-hidden="true">
            {months.map((m, i) =>
              i === 0 || i === months.length - 1 ? <span key={m.month}>{monthLabel(m.month, lang)}</span> : null
            )}
          </div>
        </figure>
      ) : null}
      {/* Rarely followed outbound links: folded into one collapsed group so the
          result loop stays short (control-economy, one-screen loop). */}
      {card.outliers.length || card.similarChannels.length ? (
        <details className="ss-tool-more card-more">
          <summary>{strings.chMoreFindings}</summary>
          <div className="ss-tool-part">
            {card.outliers.length ? (
              <div className="outliers">
                <h4>{strings.chOutliersTitle}</h4>
                <ul className="outlier-list">
                  {card.outliers.map((o) => (
                    <li key={o.videoId}>
                      <a className="outlier-link" href={`https://www.youtube.com/watch?v=${o.videoId}`}>
                        {o.title}
                      </a>
                      <span>{fmt(o.views, lang)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {card.similarChannels.length ? (
              <div className="similar">
                <h4>{strings.chSimilarTitle}</h4>
                <ul className="sim-list">
                  {card.similarChannels.map((s) => (
                    <li key={s.channelId}>
                      <a className="outlier-link" href={`https://www.youtube.com/channel/${s.channelId}`}>
                        {s.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </details>
      ) : null}
      {card.dataGaps.length ? <p className="tool-status">{strings.chDataGaps}</p> : null}
      {footer ?? null}
    </div>
  );
}

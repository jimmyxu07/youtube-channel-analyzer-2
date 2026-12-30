"use client";

// Channel health card — server-run tool (POST /api/analyze).
// DOM contract: data-capability="channel-analyzer" data-operation="tool-spec",
// data-tool-input="channel", .capability-actions button.primary,
// data-tool-output, data-tool-blocker on error states.
// Every word comes from the strings prop (lib/ui-strings), never inline.

import { useEffect, useRef, useState } from "react";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import { taskAttempt, track } from "@/lib/track";
import { OfferCard } from "@/components/Paywall";
import HealthCardView, { type HealthCard } from "./HealthCardView";

type Status = { kind: "info" | "error"; text: string } | null;
type Blocker = "login_required" | "quota_exhausted" | "site_daily_cap" | "api_key_missing" | null;

const STORAGE_KEY = "channel-analyzer-input";
const ALLOWANCE_KEY = "channel-analyzer-allowance";

// The result's own download: the card as CSV, built here so nothing leaves
// the visitor's device. Fields with a comma, quote or newline are quoted.
function csvField(value: string | number | null | undefined): string {
  const s = value == null ? "" : String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function cardCsv(card: HealthCard): string {
  const rows: (string | number | null)[][] = [
    ["field", "value"],
    ["channel", card.title ?? card.channelId],
    ["channel_id", card.channelId],
    ["source", card.source],
    ["subscribers", card.subscribers],
    ["total_views", card.totalViews],
    ["uploads_per_week", card.uploadsPerWeek],
    ["recent_videos", card.recentVideos],
    ["recent_views_total", card.totalRecentViews],
    ["avg_views_per_video", card.avgViewsPerVideo],
    ["earnings_monthly_low_usd", card.earningsEstimate?.monthlyLow ?? null],
    ["earnings_monthly_high_usd", card.earningsEstimate?.monthlyHigh ?? null],
    ["earnings_yearly_low_usd", card.earningsEstimate?.yearlyLow ?? null],
    ["earnings_yearly_high_usd", card.earningsEstimate?.yearlyHigh ?? null],
    ...card.outliers.map((o) => ["standout_video", `${o.title} — ${o.views} views — youtube.com/watch?v=${o.videoId}`]),
    ...card.monthlyViews.map((m) => [`monthly_views_${m.month}`, m.views]),
  ];
  return rows.map((r) => r.map(csvField).join(",")).join("\r\n");
}

// The card as plain text for the Copy card action.
function cardText(card: HealthCard): string {
  return [
    card.title ?? card.channelId ?? "Channel",
    `subscribers: ${card.subscribers ?? "not public"}`,
    `total views: ${card.totalViews ?? "—"}`,
    `upload cadence: ${card.uploadsPerWeek ?? "—"} videos / week`,
    `recent videos: ${card.recentVideos}`,
    `avg views / video: ${card.avgViewsPerVideo ?? "—"}`,
    `estimated earnings this month: $${card.earningsEstimate?.monthlyLow ?? "?"}–$${card.earningsEstimate?.monthlyHigh ?? "?"} (unofficial estimate)`,
  ].join("\n");
}

// Text profile: when what was pasted is not a channel reference but a block
// of writing, the tool measures the text right here instead of sending it
// anywhere. A channel reference is a YouTube URL, a @handle, a UC id, or a
// single bare token that could be a channel name; spaced prose is text.
function looksLikeChannelRef(raw: string): boolean {
  const t = raw.trim();
  if (/youtube\.com\/|youtu\.be\//i.test(t)) return true;
  if (/^@[\p{L}\p{N}_.-]{1,30}$/u.test(t)) return true;
  if (/^UC[\w-]{22}$/.test(t)) return true;
  return /^\S{1,80}$/.test(t);
}

type TextStats = {
  words: number;
  readingMin: number;
  sentences: number;
  avgSentence: number;
  opening: string;
  closing: string;
  topWords: string[];
};

const TEXT_STOPWORDS = new Set([
  "the", "and", "that", "have", "for", "not", "with", "you", "this", "but",
  "his", "from", "they", "she", "will", "one", "all", "would", "there",
  "their", "what", "out", "about", "who", "get", "which", "when", "make",
  "can", "like", "just", "him", "know", "take", "into", "your", "some",
  "could", "them", "than", "then", "now", "look", "only", "come", "over",
  "also", "back", "after", "use", "two", "how", "our", "work", "first",
  "well", "way", "even", "new", "want", "because", "any", "these", "give",
  "day", "most", "was", "were", "been", "has", "had", "did", "its", "her",
  "said",
]);

function analyzeText(raw: string): TextStats {
  const wordList = raw.match(/[\p{L}\p{N}'’-]+/gu) ?? [];
  const sentenceList = raw
    .split(/(?:[.!?]+["'”’)\]]*\s*)|(?:\n+)\s*/u)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => /[\p{L}\p{N}]/u.test(s));
  const sentences = Math.max(sentenceList.length, 1);
  const trimSentence = (s: string): string =>
    s.length > 180 ? `${s.slice(0, 177).trimEnd()}…` : s;
  const counts = new Map<string, number>();
  for (const word of wordList) {
    const key = word.toLowerCase().replace(/^[-'’]+|[-'’]+$/g, "");
    if (key.length < 3 || TEXT_STOPWORDS.has(key)) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const topWords = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([word]) => word);
  return {
    words: wordList.length,
    readingMin: Math.max(1, Math.ceil(wordList.length / 220)),
    sentences,
    avgSentence: Math.round(wordList.length / sentences),
    opening: trimSentence(sentenceList[0] ?? ""),
    closing: trimSentence(sentenceList[sentenceList.length - 1] ?? ""),
    topWords,
  };
}

function textCsv(stats: TextStats): string {
  const rows: (string | number)[][] = [
    ["field", "value"],
    ["words", stats.words],
    ["reading_minutes", stats.readingMin],
    ["sentences", stats.sentences],
    ["avg_sentence_words", stats.avgSentence],
    ["opening_line", stats.opening],
    ["closing_line", stats.closing],
    ["top_words", stats.topWords.join(" ")],
  ];
  return rows
    .map((row) => row.map((cell) => (typeof cell === "string" ? csvField(cell) : String(cell))).join(","))
    .join("\r\n");
}

function textSummary(stats: TextStats): string {
  return [
    "Text analysis",
    `words: ${stats.words.toLocaleString("en-US")}`,
    `reading time: ~${stats.readingMin} min`,
    `sentences: ${stats.sentences.toLocaleString("en-US")}`,
    `avg sentence: ${stats.avgSentence} words`,
    `most used words: ${stats.topWords.join(", ")}`,
  ].join("\n");
}

// Clipboard write with the DOM fallback a button gesture allows, so the
// "Copied" confirmation is honest in browsers that refuse the async API.
function copyPlain(raw: string, done: () => void): void {
  const viaSelection = (): void => {
    try {
      const area = document.createElement("textarea");
      area.value = raw;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(area);
      if (ok) done();
    } catch {
      /* clipboard unavailable in this browser */
    }
  };
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(raw).then(done).catch(viaSelection);
  } else {
    viaSelection();
  }
}

export default function ChannelHealthTool({
  strings,
  actionLabel,
}: {
  strings: UiStrings;
  actionLabel?: string;
}) {
  const [value, setValue] = useState("");
  const [state, setState] = useState<"idle" | "working" | "success" | "error">("idle");
  const [blocker, setBlocker] = useState<Blocker>(null);
  const [status, setStatus] = useState<Status>(null);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<string | null>(null);
  const [card, setCard] = useState<HealthCard | null>(null);
  const [text, setText] = useState<TextStats | null>(null);
  const [allowance, setAllowance] = useState<string | null>(null);
  const [quota, setQuota] = useState<{ title: string; detail: string; planLine: string | null } | null>(null);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const [payLive, setPayLive] = useState(false);
  const paywallShownFor = useRef<HealthCard | null>(null);
  const paywallRef = useRef<HTMLDivElement | null>(null);

  // Buying opens only when the payment platform's keys are saved and the
  // product catalog is registered: the Worker's /api/pay/status says so.
  // Until then this tool renders no checkout control and no /api/pay link
  // anywhere (the /pricing/ checkout links disable after hydration).
  useEffect(() => {
    let live = true;
    fetch("/api/pay/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { keysBound?: boolean; products?: Record<string, unknown> } | null) => {
        if (live && data?.keysBound && Object.keys(data.products ?? {}).length > 0) setPayLive(true);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  // One paywall_shown per result: the first time the offer shows for a given
  // card; a fresh result reports again.
  useEffect(() => {
    if (!card || !payLive || paywallShownFor.current === card) return;
    paywallShownFor.current = card;
    track("paywall_shown", { moment: "export", offer_id: "pro" });
  }, [card, payLive]);

  // On a phone the card alone is taller than the viewport, so the offer under
  // it starts off-screen. Bring it into view with the minimal scroll
  // (block:"nearest" bottom-aligns it, keeping the CSV row above it on
  // screen); desktop never scrolls for it.
  useEffect(() => {
    if (!card || !payLive) return;
    if (!window.matchMedia("(max-width: 767px)").matches) return;
    const id = window.requestAnimationFrame(() => {
      paywallRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    return () => window.cancelAnimationFrame(id);
  }, [card, payLive]);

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
    // Show the remaining-free-count before the visitor submits anything:
    // restore the last allowance the server reported.
    try {
      const savedAllowance = localStorage.getItem(ALLOWANCE_KEY);
      if (savedAllowance) {
        const raw = JSON.parse(savedAllowance) as {
          left?: unknown;
          limit?: unknown;
          period?: unknown;
        };
        if (
          typeof raw.left === "number" &&
          typeof raw.limit === "number" &&
          typeof raw.period === "string"
        ) {
          setAllowance(
            formatMessage(strings.chAllowanceLeft, {
              left: raw.left,
              limit: raw.limit,
              period: raw.period,
            }),
          );
        }
      }
    } catch {
      /* storage unavailable or corrupt */
    }
    // Ask the server for the current allowance too: a first-time visitor has
    // nothing saved yet, and the saved count may be stale after a reset.
    fetch("/api/allowance")
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.ok) return;
        const { left, limit, period } = data as { left?: unknown; limit?: unknown; period?: unknown };
        if (typeof left !== "number" || typeof limit !== "number" || typeof period !== "string") return;
        try {
          localStorage.setItem(ALLOWANCE_KEY, JSON.stringify({ left, limit, period }));
        } catch {
          /* storage unavailable */
        }
        setAllowance(formatMessage(strings.chAllowanceLeft, { left, limit, period }));
      })
      .catch(() => {
        /* offline or backend down: the saved allowance stands */
      });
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
    // Pasted writing that is clearly not a channel reference gets an honest
    // text profile, measured on the visitor's device: nothing is sent, no
    // quota is spent, and a non-channel input never dead-ends in an error.
    if (!looksLikeChannelRef(input) && input.length >= 40) {
      const attempt = taskAttempt("channel-analyzer");
      track("task_start", { tool: "channel-analyzer", attempt_id: attempt.id, retry: attempt.retry || undefined });
      setState("working");
      setBlocker(null);
      setCard(null);
      setText(null);
      setQuota(null);
      setStatus(null);
      setProgress(70);
      setStage(strings.chTextMeasuring);
      await new Promise((resolve) => setTimeout(resolve, 350));
      stopProgress();
      setText(analyzeText(input));
      track("task_complete", { tool: "channel-analyzer", attempt_id: attempt.id });
      setState("success");
      return;
    }
    const attempt = taskAttempt("channel-analyzer");
    track("task_start", { tool: "channel-analyzer", attempt_id: attempt.id, retry: attempt.retry || undefined });
    setState("working");
    setBlocker(null);
    setCard(null);
    setQuota(null);
    setStatus(null);
    startProgress();
    let data: { ok?: boolean; card?: HealthCard; error?: { code?: string; detail?: string }; resets_at?: string } | null = null;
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
        try {
          localStorage.setItem(
            ALLOWANCE_KEY,
            JSON.stringify({ left: Number(rem), limit: Number(lim), period }),
          );
        } catch {
          /* storage unavailable */
        }
        setAllowance(formatMessage(strings.chAllowanceLeft, { left: rem, limit: lim, period }));
      }
      data = await res.json().catch(() => null);
      if (res.ok && data?.ok && data.card) {
        stopProgress();
        setCard(data.card);
        track("task_complete", { tool: "channel-analyzer", attempt_id: attempt.id });
        setState("success");
        return;
      }
      const code = data?.error?.code ?? (res.status === 404 ? "channel_not_found" : res.status === 400 ? "invalid_channel" : "network_error");
      track("task_error", { tool: "channel-analyzer", attempt_id: attempt.id, reason: code });
      stopProgress();
      setState("error");
      if (code === "login_required") {
        setBlocker("login_required");
        saveInputForSignIn();
        setQuota({ title: strings.chQuotaTitle, detail: strings.chQuotaDetail, planLine: null });
      } else if (code === "quota_exceeded" || code === "quota_exhausted") {
        setBlocker("quota_exhausted");
        setQuota({
          title: strings.chQuotaTitle,
          detail: data?.error?.detail ?? strings.chQuotaDetail,
          planLine: strings.chSeePlans,
        });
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
      track("task_error", { tool: "channel-analyzer", attempt_id: attempt.id, reason: "network_error" });
      setStatus({ kind: "error", text: strings.chErrorNetwork });
    }
  }

  const ready = value.trim().length > 0;

  return (
    <section
      className="tool-card"
      data-capability="channel-analyzer"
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
        {/* The sample way in: visible right under the field — never folded,
            so QA's sample press and the platform's example step can click it. */}
        <div className="example-row">
          <button
            type="button"
            className="btn btn-secondary example-btn"
            data-shipsite-example
            onClick={() => {
              setValue("@mkbhd");
              setState("idle");
              setStatus(null);
              document.getElementById("channel-health-input")?.focus();
            }}
          >
            {strings.chExampleLabel}
          </button>
          <span className="example-credit">
            <a
              data-shipsite-example-credit
              className="quiet-link"
              href="https://www.youtube.com/@mkbhd"
              target="_blank"
              rel="noopener noreferrer"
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
            data-ready={ready ? undefined : "false"}
            aria-busy={state === "working" || undefined}
            onClick={(e) => {
              if (!ready) {
                e.preventDefault();
                setState("error");
                setStatus({ kind: "error", text: strings.chEmptyInput });
              }
            }}
          >
            {state === "working"
              ? strings.chStartWorking
              : ready
                ? (actionLabel ?? strings.chStartReady)
                : strings.chStartWaiting}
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

      {allowance ? <p className="allowance-line">{allowance}</p> : null}

      <div data-tool-output>
        {state === "idle" ? (
          // A real <label for> the input: tapping the hint anywhere focuses
          // the field natively — no JavaScript, no dead click on a phone.
          <label className="tool-status tool-hint" htmlFor="channel-health-input">
            {strings.chHint}
          </label>
        ) : null}

        {card ? (
          <HealthCardView
            card={card}
            strings={strings}
            footer={
              <p className="tool-status">
                <button
                  type="button"
                  className="quiet-link"
                  data-shipsite-copy="card"
                  onClick={() => {
                    navigator.clipboard
                      ?.writeText(cardText(card))
                      .then(() => {
                        setCopied(true);
                        window.setTimeout(() => setCopied(false), 2000);
                      })
                      .catch(() => {});
                  }}
                >
                  {copied ? strings.chCopied : strings.chCopyCard}
                </button>
                {" · "}
                <a
                  className="quiet-link"
                  data-shipsite-export="csv"
                  href={`data:text/csv;charset=utf-8,${encodeURIComponent(cardCsv(card))}`}
                  download={`channel-analyzer-${(card.channelId || "channel").replace(/[^A-Za-z0-9_-]+/g, "").slice(0, 40)}.csv`}
                  onClick={() => track("export", { format: "csv", tool: "channel-analyzer" })}
                >
                  {strings.chDownloadLabel}
                </a>
                {" · "}
                <button
                  type="button"
                  className="quiet-link"
                  onClick={() => {
                    setCard(null);
                    setState("idle");
                    setStatus(null);
                  }}
                >
                  {strings.chAnalyzeAnother}
                </button>
              </p>
            }
          />
        ) : null}

        {card && payLive ? (
          // The export-moment offer beside the free CSV download, which stays
          // complete. At most one paid CTA at the result: this card is it.
          <div
            ref={paywallRef}
            onClickCapture={(event) => {
              if ((event.target as HTMLElement).closest("[data-shipsite-cta]")) {
                track("cta_click", { moment: "export", offer_id: "pro" });
              }
            }}
          >
            <OfferCard
              moment="export"
              offer={{
                id: "pro",
                tierId: "pro",
                button: strings.chPaywallButton,
                terms: null,
                href: "/api/pay/checkout?plan=pro",
              }}
              title={strings.chPaywallTitle}
              bullets={[strings.chPaywallBullet1, strings.chPaywallBullet2, strings.chPaywallBullet3]}
              workaround={strings.chOfferWorkaround}
            />
          </div>
        ) : null}

        {text ? (
          // Pasted-text profile: the honest answer for a non-channel input,
          // measured locally, in the same card language as the channel card.
          <div className="health-card text-card">
            <h3 className="text-card-title">{strings.chTextTitle}</h3>
            <p className="tool-status">
              {formatMessage(strings.chTextLead, { words: text.words.toLocaleString("en-US") })}
            </p>
            <dl className="health-vitals">
              <div className="vital">
                <dt>{strings.chTextWords}</dt>
                <dd>{text.words.toLocaleString("en-US")}</dd>
              </div>
              <div className="vital">
                <dt>{strings.chTextReading}</dt>
                <dd>
                  ~{text.readingMin} <span className="est-unit">{strings.chTextMin}</span>
                </dd>
              </div>
              <div className="vital">
                <dt>{strings.chTextSentences}</dt>
                <dd>{text.sentences.toLocaleString("en-US")}</dd>
              </div>
              <div className="vital">
                <dt>{strings.chTextAvgSentence}</dt>
                <dd>{text.avgSentence}</dd>
              </div>
            </dl>
            <figure className="text-quote">
              <blockquote>{text.opening}</blockquote>
              <figcaption>{strings.chTextOpening}</figcaption>
            </figure>
            <figure className="text-quote">
              <blockquote>{text.closing}</blockquote>
              <figcaption>{strings.chTextClosing}</figcaption>
            </figure>
            <p className="text-topwords">
              <strong>{strings.chTextTopWords}:</strong> {text.topWords.join(", ")}
            </p>
            <p className="tool-status">{strings.chTextLocal}</p>
            <p className="tool-status">
              <button
                type="button"
                className="quiet-link"
                data-shipsite-copy="text"
                onClick={() => copyPlain(textSummary(text), () => {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 2000);
                })}
              >
                {copied ? strings.chTextCopied : strings.chTextCopy}
              </button>
              {" · "}
              <a
                className="quiet-link"
                data-shipsite-export="csv"
                href={`data:text/csv;charset=utf-8,${encodeURIComponent(textCsv(text))}`}
                download={`${strings.chTextFilename}.csv`}
                onClick={() => track("export", { format: "csv", tool: "channel-analyzer" })}
              >
                {strings.chDownloadLabel}
              </a>
              {" · "}
              <button
                type="button"
                className="quiet-link"
                onClick={() => {
                  setText(null);
                  setState("idle");
                  setStatus(null);
                  setValue("");
                }}
              >
                {strings.chAnalyzeAnother}
              </button>
            </p>
          </div>
        ) : null}
      </div>
    </section>
  );
}

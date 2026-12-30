"use client";

// YouTube keyword suggester — a seed in, POST /api/keywords answers with
// YouTube's own autocomplete phrases plus the titles and tags of real public
// videos that match the seed today. No volume numbers: the tool shows what
// YouTube itself surfaces, never an estimate (content/keyword_tool_youtube.json).
// DOM contract: data-capability="keyword-suggester" data-operation="tool-spec",
// data-tool-input="seed", .capability-actions button.primary, data-tool-output,
// data-tool-blocker on the error state.
// Every word comes from the strings prop (lib/ui-strings), never inline.

import { useState } from "react";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import { taskAttempt, track } from "@/lib/track";

type VideoIdea = { title: string; channel: string; tags: string[] };

type KeywordResult = {
  seed: string;
  autocomplete: string[];
  video_ideas: VideoIdea[];
  note: string;
  cached: boolean;
};

type KeywordsResponse = {
  ok?: boolean;
  seed?: string;
  autocomplete?: string[];
  video_ideas?: VideoIdea[];
  note?: string;
  cached?: boolean;
  error?: { code?: string; detail?: string };
};

// Standard CSV for one search: the seed, every phrase and every video row,
// so the research travels with the visitor.
function keywordsCsv(result: KeywordResult): string {
  const cell = (v: string | number): string => {
    const s = String(v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const rows: (string | number)[][] = [["kind", "value"], ["seed", result.seed]];
  for (const phrase of result.autocomplete) rows.push(["autocomplete", phrase]);
  for (const idea of result.video_ideas) {
    rows.push(["video_title", idea.title]);
    rows.push(["video_channel", idea.channel]);
    rows.push(["video_tags", idea.tags.join(", ")]);
  }
  if (result.note) rows.push(["note", result.note]);
  return rows.map((row) => row.map(cell).join(",")).join("\r\n");
}

export default function KeywordSuggesterTool({ strings }: { strings: UiStrings }) {
  const [seed, setSeed] = useState("");
  const [state, setState] = useState<"idle" | "working" | "success" | "error">("idle");
  const [status, setStatus] = useState<string | null>(null);
  const [result, setResult] = useState<KeywordResult | null>(null);

  async function run(event: React.FormEvent) {
    event.preventDefault();
    const attempt = taskAttempt("keyword-suggester");
    track("task_start", { tool: "keyword-suggester", attempt_id: attempt.id, retry: attempt.retry || undefined });
    const seedValue = seed.trim();
    if (!seedValue) {
      track("task_error", { tool: "keyword-suggester", attempt_id: attempt.id, reason: "invalid_input" });
      setState("error");
      setResult(null);
      setStatus(strings.kwEmptyInput);
      return;
    }
    setState("working");
    setStatus(null);
    try {
      const res = await fetch("/api/keywords", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ seed: seedValue }),
      });
      const data = (await res.json().catch(() => null)) as KeywordsResponse | null;
      if (res.ok && data && data.ok !== false && Array.isArray(data.autocomplete)) {
        setResult({
          seed: data.seed ?? seedValue,
          autocomplete: data.autocomplete,
          video_ideas: Array.isArray(data.video_ideas) ? data.video_ideas : [],
          note: typeof data.note === "string" ? data.note : "",
          cached: data.cached === true,
        });
        track("task_complete", { tool: "keyword-suggester", attempt_id: attempt.id });
        setState("success");
        return;
      }
      track("task_error", {
        tool: "keyword-suggester",
        attempt_id: attempt.id,
        reason: data?.error?.code ?? "keywords_failed",
      });
      setState("error");
      setResult(null);
      setStatus(
        data?.error?.code === "quota_exceeded" ||
          data?.error?.code === "site_daily_cap" ||
          data?.error?.code === "login_required"
          ? strings.kwQuotaLine
          : (data?.error?.detail ?? strings.kwErrorNetwork),
      );
    } catch {
      track("task_error", { tool: "keyword-suggester", attempt_id: attempt.id, reason: "network_error" });
      setState("error");
      setResult(null);
      setStatus(strings.kwErrorNetwork);
    }
  }

  const ready = seed.trim().length > 0;

  return (
    <section
      className="tool-card"
      data-capability="keyword-suggester"
      data-operation="tool-spec"
      data-state={state}
      data-tool-blocker={state === "error" ? "invalid_input" : undefined}
      aria-label={strings.kwCardLabel}
    >
      <div className="tool-grid">
        <form noValidate onSubmit={run}>
          <label className="field-label" htmlFor="kw-seed">
            {strings.kwSeedLabel}
          </label>
          <input
            id="kw-seed"
            className="input"
            type="text"
            name="seed"
            data-tool-input="seed"
            value={seed}
            onChange={(e) => setSeed(e.target.value)}
            placeholder={strings.kwSeedPlaceholder}
            autoComplete="off"
          />
          <p className="estimate-note">{strings.kwSeedHelper}</p>
          <div className="capability-actions">
            <button
              type="submit"
              className="btn btn-primary primary"
              data-jtbd-action="suggest-keywords"
              aria-disabled={!ready || undefined}
              aria-busy={state === "working" || undefined}
              onClick={(e) => {
                if (!ready) {
                  e.preventDefault();
                  setState("error");
                  setStatus(strings.kwEmptyInput);
                }
              }}
            >
              {state === "working" ? strings.kwStartWorking : ready ? strings.kwStartReady : strings.kwStartWaiting}
            </button>
          </div>
        </form>

        <div className="kw-out" data-tool-output>
          {status ? (
            <p className="tool-status" data-kind={state === "error" ? "error" : "hint"} role="status">
              {status}
            </p>
          ) : null}
          {result ? (
            <div className="kw-result" data-state="result">
              {result.cached ? <p className="estimate-note">{strings.kwCachedLine}</p> : null}
              <div className="kw-block">
                <h4>{strings.kwAutocompleteTitle}</h4>
                <p className="estimate-note">
                  {formatMessage(strings.kwAutocompleteLead, { seed: result.seed })}
                </p>
                {result.autocomplete.length ? (
                  <ol className="kw-phrases">
                    {result.autocomplete.map((phrase, i) => (
                      <li key={`${i}-${phrase}`}>{phrase}</li>
                    ))}
                  </ol>
                ) : (
                  <p className="estimate-note">{strings.kwNoResults}</p>
                )}
              </div>
              <div className="kw-block">
                <h4>{formatMessage(strings.kwVideoIdeasTitle, { seed: result.seed })}</h4>
                <p className="estimate-note">{strings.kwVideoIdeasLead}</p>
                {result.video_ideas.length ? (
                  <ul className="kw-videos">
                    {result.video_ideas.map((idea, i) => (
                      <li key={`v-${i}`}>
                        <strong>{idea.title}</strong>
                        <span className="kw-channel">{idea.channel}</span>
                        {idea.tags.length ? (
                          <p className="kw-tags">
                            <span>{strings.kwTagsLabel}: </span>
                            {idea.tags.join(", ")}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="estimate-note">{strings.kwNoResults}</p>
                )}
              </div>
              {result.note ? <p className="estimate-note">{result.note}</p> : null}
              <p className="tool-status">
                <a
                  className="quiet-link"
                  data-shipsite-export="csv"
                  href={`data:text/csv;charset=utf-8,${encodeURIComponent(keywordsCsv(result))}`}
                  download="youtube-keywords.csv"
                  onClick={() => track("export", { format: "csv", tool: "keyword-suggester" })}
                >
                  {strings.kwDownloadCsv}
                </a>
              </p>
              <p className="tool-status">
                <a className="quiet-link" href="/">
                  {strings.kwAnalyzeCta}
                </a>
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

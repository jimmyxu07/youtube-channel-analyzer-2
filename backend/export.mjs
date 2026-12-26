// CSV and PDF rendering of a stored analysis (POST /api/export -> GET
// download). The payload is the exact card /api/analyze returned and cached,
// so the export is the analysis itself, not a re-computation. No dependency,
// no WASM: the CSV is escaped text and the PDF is a small hand-assembled
// one-page document (Helvetica, one column), valid per PDF 1.4.

function csvEscape(value) {
  const s = value == null ? "" : String(value);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

const n = (v) => (typeof v === "number" ? v.toLocaleString("en-US") : v ?? "");

export function buildCsv(card) {
  const rows = [["metric", "value"]];
  const put = (k, v) => rows.push([k, v == null ? "" : v]);
  put("channel", card.title ?? "");
  put("channel_id", card.channelId ?? "");
  put("data_source", card.source ?? "api");
  put("fetched_at", card.fetchedAt ?? "");
  put("subscribers", card.subscribers ?? "");
  put("uploads_per_week", card.uploadsPerWeek ?? "");
  put("recent_videos_sampled", card.recentVideos ?? "");
  put("total_recent_views", card.totalRecentViews ?? "");
  put("avg_views_per_video", card.avgViewsPerVideo ?? "");
  put("monthly_views_low", card.earningsEstimate?.monthlyLow ?? "");
  put("monthly_views_high", card.earningsEstimate?.monthlyHigh ?? "");
  put("yearly_estimate_low_usd", card.earningsEstimate?.yearlyLow ?? "");
  put("yearly_estimate_high_usd", card.earningsEstimate?.yearlyHigh ?? "");
  for (const m of card.monthlyViews ?? []) put(`views_${m.month}`, m.views ?? "");
  for (const v of card.outliers ?? []) put(`outlier_video_${v.videoId}`, `${n(v.views)} views - ${v.title ?? ""}`);
  return rows.map((r) => r.map(csvEscape).join(",")).join("\r\n") + "\r\n";
}

function pdfLines(card) {
  const money = card.earningsEstimate ?? {};
  const lines = [
    "YouTube Channel Analyzer - channel analysis",
    card.title ?? "Channel",
    "",
    `Channel ID: ${card.channelId ?? "-"}`,
    `Subscribers: ${card.subscribers != null ? n(card.subscribers) : "not public"}`,
    `Uploads per week: ${card.uploadsPerWeek ?? "-"}`,
    `Recent videos sampled: ${card.recentVideos ?? 0}`,
    `Views on the recent videos: ${n(card.totalRecentViews)}`,
    `Average views per video: ${n(card.avgViewsPerVideo)}`,
    "",
    "Earnings estimate (RPM $2-$11 per 1,000 views)",
    `Monthly: $${money.monthlyLow ?? "-"} - $${money.monthlyHigh ?? "-"}`,
    `Yearly: $${money.yearlyLow ?? "-"} - $${money.yearlyHigh ?? "-"}`,
    "",
    "Views by month",
  ];
  for (const m of (card.monthlyViews ?? []).slice(-12)) {
    lines.push(`  ${m.month}: ${m.views != null ? n(m.views) : "no data"}`);
  }
  lines.push("", "Recent videos");
  for (const v of (card.outliers ?? []).slice(0, 8)) {
    lines.push(`  ${n(v.views)} views  ${String(v.title ?? "").slice(0, 70)}`);
  }
  lines.push("", `Fetched ${card.fetchedAt ?? ""} (source: ${card.source ?? "api"}).`);
  lines.push("Estimates are ranges from public view counts, not guarantees.");
  return lines.slice(0, 56);
}

const pdfEsc = (s) =>
  String(s)
    .replace(/[^\x20-\x7e]/g, "?")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");

export function buildPdf(card) {
  const stream = pdfLines(card)
    .map((s, i) => `BT /F1 10 Tf 48 ${760 - i * 13} Td (${pdfEsc(s)}) Tj ET`)
    .join("\n");
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];
  let out = "%PDF-1.4\n";
  const offsets = [];
  objs.forEach((body, i) => {
    offsets.push(Buffer.byteLength(out));
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefStart = Buffer.byteLength(out);
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return out;
}

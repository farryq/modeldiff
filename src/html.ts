import type { ModelDiffReport } from "./diff.js";

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderModelDiffHtml(report: ModelDiffReport, title = "modeldiff Comparison Report"): string {
  const verdictColor =
    report.verdict === "upgrade" ? "#22c55e" : report.verdict === "regression" ? "#ef4444" : "#38bdf8";

  const listBlock = (label: string, ids: string[], color: string) =>
    ids.length === 0
      ? `<p style="color:#94a3b8;margin:6px 0;">None</p>`
      : `<div class="chips">${ids.map((id) => `<code style="border:1px solid ${color};color:${color};">${escapeHtml(id)}</code>`).join(" ")}</div>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(title)}</title>
<style>
  :root { color-scheme: dark; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0b1020; color: #e2e8f0; line-height: 1.5; }
  .wrap { max-width: 960px; margin: 0 auto; padding: 32px 20px 64px; }
  header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px; margin-bottom: 24px; }
  h1 { margin: 0; font-size: 24px; color: #f8fafc; }
  .sub { color: #94a3b8; font-size: 13px; margin-top: 4px; }
  .pill { padding: 8px 16px; border-radius: 999px; font-weight: 800; color: ${verdictColor}; border: 1px solid ${verdictColor}; background: #111827; }
  .card { background: #111827; border: 1px solid #1f2937; border-radius: 14px; padding: 20px; margin-bottom: 20px; }
  h2 { margin: 0 0 12px; font-size: 16px; color: #f1f5f9; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(165px, 1fr)); gap: 12px; }
  .metric { background: #0f172a; border: 1px solid #1e293b; border-radius: 10px; padding: 14px; }
  .label { font-size: 12px; color: #94a3b8; }
  .value { font-size: 20px; font-weight: 700; color: #f8fafc; margin-top: 4px; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; background: #1e293b; padding: 3px 8px; border-radius: 6px; }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div>
      <h1>${escapeHtml(title)}</h1>
      <div class="sub">${escapeHtml(report.baselineName)} &rarr; ${escapeHtml(report.candidateName)} &middot; ${report.matchedIds} matched prompt(s)</div>
    </div>
    <div class="pill">${report.verdict.toUpperCase()}</div>
  </header>
  <section class="card">
    <div class="grid">
      <div class="metric"><div class="label">Pass Rate</div><div class="value">${report.baselinePassRatePct}% &rarr; ${report.candidatePassRatePct}%</div></div>
      <div class="metric"><div class="label">JSON Valid</div><div class="value">${report.baselineJsonValidPct}% &rarr; ${report.candidateJsonValidPct}%</div></div>
      <div class="metric"><div class="label">P95 Latency</div><div class="value">${report.baselineP95Ms} &rarr; ${report.candidateP95Ms}ms</div></div>
      <div class="metric"><div class="label">Tokens Delta</div><div class="value">${report.tokenDeltaPct >= 0 ? "+" : ""}${report.tokenDeltaPct}%</div></div>
      <div class="metric"><div class="label">Cost Delta</div><div class="value">${report.costDeltaUsd >= 0 ? "+" : ""}$${report.costDeltaUsd.toFixed(4)}</div></div>
    </div>
  </section>
  <section class="card">
    <h2>Improved Prompts (${report.improvedIds.length})</h2>
    ${listBlock("Improved", report.improvedIds, "#22c55e")}
  </section>
  <section class="card">
    <h2>Regressed Prompts (${report.regressedIds.length})</h2>
    ${listBlock("Regressed", report.regressedIds, "#ef4444")}
  </section>
</div>
</body>
</html>`;
}

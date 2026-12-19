import fs from "node:fs";

export interface ModelRunRecord {
  id: string;
  pass?: boolean;
  output?: string;
  latencyMs?: number;
  inputTokens?: number;
  outputTokens?: number;
  costUsd?: number;
}

export interface ModelDiffReport {
  baselineName: string;
  candidateName: string;
  matchedIds: number;
  baselinePassRatePct: number;
  candidatePassRatePct: number;
  passRateDeltaPct: number;
  baselineJsonValidPct: number;
  candidateJsonValidPct: number;
  baselineP50Ms: number;
  candidateP50Ms: number;
  baselineP95Ms: number;
  candidateP95Ms: number;
  baselineTotalTokens: number;
  candidateTotalTokens: number;
  tokenDeltaPct: number;
  baselineTotalCostUsd: number;
  candidateTotalCostUsd: number;
  costDeltaUsd: number;
  regressedIds: string[];
  improvedIds: string[];
  unchangedCount: number;
  outputChangedIds: string[];
  verdict: "upgrade" | "neutral" | "regression";
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

function isValidJsonString(s?: string): boolean {
  if (!s) return false;
  try {
    JSON.parse(s);
    return true;
  } catch {
    return false;
  }
}

export function loadRunJsonl(filePath: string): ModelRunRecord[] {
  const raw = fs.readFileSync(filePath, "utf8").trim();
  if (!raw) return [];
  if (raw.startsWith("[")) return JSON.parse(raw) as ModelRunRecord[];
  return raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => JSON.parse(l) as ModelRunRecord);
}

export function compareModelRuns(
  baseline: ModelRunRecord[],
  candidate: ModelRunRecord[],
  options: { baselineName?: string; candidateName?: string } = {}
): ModelDiffReport {
  const baselineName = options.baselineName ?? "baseline";
  const candidateName = options.candidateName ?? "candidate";

  const baseMap = new Map(baseline.map((r) => [r.id, r]));
  const candMap = new Map(candidate.map((r) => [r.id, r]));
  const ids = [...baseMap.keys()].filter((id) => candMap.has(id)).sort();

  const baseLat: number[] = [];
  const candLat: number[] = [];
  let basePass = 0;
  let candPass = 0;
  let baseJson = 0;
  let candJson = 0;
  let baseTok = 0;
  let candTok = 0;
  let baseCost = 0;
  let candCost = 0;

  const regressedIds: string[] = [];
  const improvedIds: string[] = [];
  const outputChangedIds: string[] = [];
  let unchangedCount = 0;

  for (const id of ids) {
    const b = baseMap.get(id)!;
    const c = candMap.get(id)!;

    const bOk = Boolean(b.pass);
    const cOk = Boolean(c.pass);
    if (bOk) basePass++;
    if (cOk) candPass++;
    if (bOk && !cOk) regressedIds.push(id);
    else if (!bOk && cOk) improvedIds.push(id);
    else unchangedCount++;

    if (b.output !== undefined && c.output !== undefined && b.output !== c.output) {
      outputChangedIds.push(id);
    }

    if (isValidJsonString(b.output)) baseJson++;
    if (isValidJsonString(c.output)) candJson++;

    if (typeof b.latencyMs === "number") baseLat.push(b.latencyMs);
    if (typeof c.latencyMs === "number") candLat.push(c.latencyMs);

    baseTok += (b.inputTokens ?? 0) + (b.outputTokens ?? 0);
    candTok += (c.inputTokens ?? 0) + (c.outputTokens ?? 0);
    baseCost += b.costUsd ?? 0;
    candCost += c.costUsd ?? 0;
  }

  baseLat.sort((a, b) => a - b);
  candLat.sort((a, b) => a - b);

  const n = Math.max(1, ids.length);
  const baselinePassRatePct = ids.length ? Number(((basePass / n) * 100).toFixed(1)) : 0;
  const candidatePassRatePct = ids.length ? Number(((candPass / n) * 100).toFixed(1)) : 0;
  const passRateDeltaPct = Number((candidatePassRatePct - baselinePassRatePct).toFixed(1));
  const baselineJsonValidPct = ids.length ? Number(((baseJson / n) * 100).toFixed(1)) : 0;
  const candidateJsonValidPct = ids.length ? Number(((candJson / n) * 100).toFixed(1)) : 0;
  const tokenDeltaPct = baseTok > 0 ? Number((((candTok - baseTok) / baseTok) * 100).toFixed(1)) : 0;
  const baselineTotalCostUsd = Number(baseCost.toFixed(4));
  const candidateTotalCostUsd = Number(candCost.toFixed(4));
  const costDeltaUsd = Number((candidateTotalCostUsd - baselineTotalCostUsd).toFixed(4));

  const verdict: ModelDiffReport["verdict"] =
    regressedIds.length > improvedIds.length || passRateDeltaPct < 0
      ? "regression"
      : improvedIds.length > regressedIds.length || passRateDeltaPct > 0
        ? "upgrade"
        : "neutral";

  return {
    baselineName,
    candidateName,
    matchedIds: ids.length,
    baselinePassRatePct,
    candidatePassRatePct,
    passRateDeltaPct,
    baselineJsonValidPct,
    candidateJsonValidPct,
    baselineP50Ms: percentile(baseLat, 50),
    candidateP50Ms: percentile(candLat, 50),
    baselineP95Ms: percentile(baseLat, 95),
    candidateP95Ms: percentile(candLat, 95),
    baselineTotalTokens: baseTok,
    candidateTotalTokens: candTok,
    tokenDeltaPct,
    baselineTotalCostUsd,
    candidateTotalCostUsd,
    costDeltaUsd,
    regressedIds,
    improvedIds,
    unchangedCount,
    outputChangedIds,
    verdict,
  };
}

export function buildDemoRuns(): { baseline: ModelRunRecord[]; candidate: ModelRunRecord[] } {
  return {
    baseline: [
      { id: "p1", pass: true, output: '{"ok":true}', latencyMs: 620, inputTokens: 400, outputTokens: 80, costUsd: 0.0024 },
      { id: "p2", pass: true, output: '{"tier":"pro"}', latencyMs: 840, inputTokens: 520, outputTokens: 110, costUsd: 0.0032 },
      { id: "p3", pass: false, output: "not json", latencyMs: 1100, inputTokens: 700, outputTokens: 180, costUsd: 0.0048 },
      { id: "p4", pass: true, output: '{"sum":42}', latencyMs: 540, inputTokens: 310, outputTokens: 50, costUsd: 0.0017 },
    ],
    candidate: [
      { id: "p1", pass: true, output: '{"ok":true}', latencyMs: 410, inputTokens: 400, outputTokens: 70, costUsd: 0.0014 },
      { id: "p2", pass: true, output: '{"tier":"pro"}', latencyMs: 590, inputTokens: 520, outputTokens: 95, costUsd: 0.0019 },
      { id: "p3", pass: true, output: '{"ok":true,"fixed":true}', latencyMs: 730, inputTokens: 700, outputTokens: 120, costUsd: 0.0026 },
      { id: "p4", pass: true, output: '{"sum":42}', latencyMs: 390, inputTokens: 310, outputTokens: 45, costUsd: 0.0010 },
    ],
  };
}

export function renderModelDiffTerminal(report: ModelDiffReport): string {
  const sign = report.passRateDeltaPct >= 0 ? "+" : "";
  const tokSign = report.tokenDeltaPct >= 0 ? "+" : "";
  const costSign = report.costDeltaUsd >= 0 ? "+" : "";
  const lines = [
    `modeldiff (${report.baselineName} -> ${report.candidateName}) — VERDICT: ${report.verdict.toUpperCase()} | ${report.matchedIds} prompt(s)`,
    `  Pass Rate : ${report.baselinePassRatePct}% -> ${report.candidatePassRatePct}% (${sign}${report.passRateDeltaPct}%) · +${report.improvedIds.length} improved · -${report.regressedIds.length} regressed`,
    `  JSON Valid: ${report.baselineJsonValidPct}% -> ${report.candidateJsonValidPct}%`,
    `  Latency   : P50 ${report.baselineP50Ms}ms -> ${report.candidateP50Ms}ms · P95 ${report.baselineP95Ms}ms -> ${report.candidateP95Ms}ms`,
    `  Tokens    : ${report.baselineTotalTokens} -> ${report.candidateTotalTokens} (${tokSign}${report.tokenDeltaPct}%)`,
    `  Cost      : $${report.baselineTotalCostUsd.toFixed(4)} -> $${report.candidateTotalCostUsd.toFixed(4)} (${costSign}$${report.costDeltaUsd.toFixed(4)})`,
  ];
  if (report.regressedIds.length > 0) {
    lines.push(`  Regressed : ${report.regressedIds.join(", ")}`);
  }
  if (report.improvedIds.length > 0) {
    lines.push(`  Improved  : ${report.improvedIds.join(", ")}`);
  }
  return lines.join("\n");
}

export function renderModelDiffMarkdown(report: ModelDiffReport): string {
  const sign = report.passRateDeltaPct >= 0 ? "+" : "";
  const tokSign = report.tokenDeltaPct >= 0 ? "+" : "";
  const costSign = report.costDeltaUsd >= 0 ? "+" : "";
  return [
    `### ⚖️ modeldiff Report (\`${report.baselineName}\` → \`${report.candidateName}\`) — **${report.verdict.toUpperCase()}**`,
    "",
    `| Metric | Baseline | Candidate | Delta |`,
    `| :--- | ---: | ---: | ---: |`,
    `| **Pass Rate** | ${report.baselinePassRatePct}% | ${report.candidatePassRatePct}% | **${sign}${report.passRateDeltaPct}%** |`,
    `| **JSON Valid** | ${report.baselineJsonValidPct}% | ${report.candidateJsonValidPct}% | — |`,
    `| **Latency P50 / P95** | ${report.baselineP50Ms} / ${report.baselineP95Ms}ms | ${report.candidateP50Ms} / ${report.candidateP95Ms}ms | — |`,
    `| **Total Tokens** | ${report.baselineTotalTokens} | ${report.candidateTotalTokens} | ${tokSign}${report.tokenDeltaPct}% |`,
    `| **Total Cost** | $${report.baselineTotalCostUsd.toFixed(4)} | $${report.candidateTotalCostUsd.toFixed(4)} | ${costSign}$${report.costDeltaUsd.toFixed(4)} |`,
  ].join("\n");
}

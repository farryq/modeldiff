import fs from "node:fs";
import path from "node:path";
import { buildDemoRuns, compareModelRuns, loadRunJsonl, renderModelDiffMarkdown, renderModelDiffTerminal } from "./diff.js";
import { renderModelDiffHtml } from "./html.js";

function argVal(args: string[], flag: string): string | undefined {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
}

function main(): void {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("-h") || args.includes("--help")) {
    console.log(`modeldiff v0.2.0 — Compare baseline vs candidate LLM run JSONL files for quality, latency & cost regressions

Usage:
  modeldiff <baseline.jsonl> <candidate.jsonl> [--max-regressions 0] [--max-cost-delta-pct 20] [--ci] [--markdown] [--html <report.html>] [--json]
  modeldiff --demo [--markdown] [--html <report.html>] [--json]`);
    return;
  }

  const isJson = args.includes("--json");
  const isMarkdown = args.includes("--markdown");
  const isCi = args.includes("--ci");
  const htmlPath = argVal(args, "--html");

  if (args.includes("--demo")) {
    const demo = buildDemoRuns();
    const report = compareModelRuns(demo.baseline, demo.candidate, {
      baselineName: "claude-3-7-sonnet",
      candidateName: "claude-sonnet-4",
    });
    if (htmlPath) {
      const dest = path.resolve(htmlPath);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, renderModelDiffHtml(report), "utf8");
      console.log(`Wrote HTML modeldiff report to ${htmlPath}`);
    } else {
      console.log(isJson ? JSON.stringify(report, null, 2) : isMarkdown ? renderModelDiffMarkdown(report) : renderModelDiffTerminal(report));
    }
    return;
  }

  const flagsWithValues = new Set(["--max-regressions", "--max-cost-delta-pct", "--html"]);
  const positionals = args.filter((a, i) => !a.startsWith("-") && !flagsWithValues.has(args[i - 1] ?? ""));
  if (positionals.length < 2) {
    console.error("Error: provide <baseline.jsonl> <candidate.jsonl> or --demo");
    process.exitCode = 2;
    return;
  }

  const base = loadRunJsonl(path.resolve(positionals[0]));
  const cand = loadRunJsonl(path.resolve(positionals[1]));
  const report = compareModelRuns(base, cand, {
    baselineName: path.basename(positionals[0]),
    candidateName: path.basename(positionals[1]),
  });

  if (htmlPath) {
    const dest = path.resolve(htmlPath);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, renderModelDiffHtml(report), "utf8");
    console.log(`Wrote HTML modeldiff report to ${htmlPath}`);
  } else {
    console.log(isJson ? JSON.stringify(report, null, 2) : isMarkdown ? renderModelDiffMarkdown(report) : renderModelDiffTerminal(report));
  }

  const maxRegRaw = argVal(args, "--max-regressions");
  const maxReg = maxRegRaw && Number.isFinite(Number(maxRegRaw)) ? Number(maxRegRaw) : 0;
  const maxCostPctRaw = argVal(args, "--max-cost-delta-pct");
  const costDeltaPct = report.baselineTotalCostUsd > 0 ? (report.costDeltaUsd / report.baselineTotalCostUsd) * 100 : 0;
  if (isCi) {
    if (report.regressedIds.length > maxReg) process.exitCode = 1;
    if (maxCostPctRaw && Number.isFinite(Number(maxCostPctRaw)) && costDeltaPct > Number(maxCostPctRaw)) {
      process.exitCode = 1;
    }
  }
}

main();

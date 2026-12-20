import fs from "node:fs";
import path from "node:path";
import { buildDemoRuns, compareModelRuns, loadRunJsonl, renderModelDiffMarkdown, renderModelDiffTerminal } from "./diff.js";
import { renderModelDiffHtml } from "./html.js";

function argVal(args: string[], flag: string): string | undefined {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
}

function writeOrPrint(content: string, outPath?: string): void {
  if (outPath) {
    const dest = path.resolve(outPath);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, content + "\n", "utf8");
    console.log(`Wrote modeldiff report to ${outPath}`);
  } else {
    console.log(content);
  }
}

function main(): void {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("-h") || args.includes("--help")) {
    console.log(`modeldiff v0.3.0 — Compare baseline vs candidate LLM run JSONL files for quality, latency & cost regressions

Usage:
  modeldiff <baseline.jsonl> <candidate.jsonl> [--max-regressions 0] [--max-cost-delta-pct 20] [--max-p95-delta-pct 25] [--ci] [--markdown] [--html <report.html>] [--out <file>] [--json]
  modeldiff --demo [--ci] [--max-regressions 0] [--max-cost-delta-pct 20] [--max-p95-delta-pct 25] [--markdown] [--html <report.html>] [--out <file>] [--json]`);
    return;
  }

  const isJson = args.includes("--json");
  const isMarkdown = args.includes("--markdown");
  const isCi = args.includes("--ci");
  const htmlPath = argVal(args, "--html");
  const outPath = argVal(args, "--out");

  let report;
  if (args.includes("--demo")) {
    const demo = buildDemoRuns();
    report = compareModelRuns(demo.baseline, demo.candidate, {
      baselineName: "claude-3-7-sonnet",
      candidateName: "claude-sonnet-4",
    });
  } else {
    const flagsWithValues = new Set(["--max-regressions", "--max-cost-delta-pct", "--max-p95-delta-pct", "--html", "--out"]);
    const positionals = args.filter((a, i) => !a.startsWith("-") && !flagsWithValues.has(args[i - 1] ?? ""));
    if (positionals.length < 2) {
      console.error("Error: provide <baseline.jsonl> <candidate.jsonl> or --demo");
      process.exitCode = 2;
      return;
    }

    const base = loadRunJsonl(path.resolve(positionals[0]));
    const cand = loadRunJsonl(path.resolve(positionals[1]));
    report = compareModelRuns(base, cand, {
      baselineName: path.basename(positionals[0]),
      candidateName: path.basename(positionals[1]),
    });
  }

  if (htmlPath) {
    const dest = path.resolve(htmlPath);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, renderModelDiffHtml(report), "utf8");
    console.log(`Wrote HTML modeldiff report to ${htmlPath}`);
  } else {
    writeOrPrint(
      isJson
        ? JSON.stringify(report, null, 2)
        : isMarkdown
          ? renderModelDiffMarkdown(report)
          : renderModelDiffTerminal(report),
      outPath
    );
  }

  const maxRegRaw = argVal(args, "--max-regressions");
  const maxReg = maxRegRaw && Number.isFinite(Number(maxRegRaw)) ? Number(maxRegRaw) : 0;
  const maxCostPctRaw = argVal(args, "--max-cost-delta-pct");
  const maxP95PctRaw = argVal(args, "--max-p95-delta-pct");
  const costDeltaPct = report.baselineTotalCostUsd > 0 ? (report.costDeltaUsd / report.baselineTotalCostUsd) * 100 : 0;
  const p95DeltaPct = report.baselineP95Ms > 0 ? ((report.candidateP95Ms - report.baselineP95Ms) / report.baselineP95Ms) * 100 : 0;
  if (isCi) {
    if (report.regressedIds.length > maxReg) process.exitCode = 1;
    if (maxCostPctRaw && Number.isFinite(Number(maxCostPctRaw)) && costDeltaPct > Number(maxCostPctRaw)) {
      process.exitCode = 1;
    }
    if (maxP95PctRaw && Number.isFinite(Number(maxP95PctRaw)) && p95DeltaPct > Number(maxP95PctRaw)) {
      process.exitCode = 1;
    }
  }
}

main();

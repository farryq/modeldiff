import path from "node:path";
import { buildDemoRuns, compareModelRuns, loadRunJsonl, renderModelDiffMarkdown, renderModelDiffTerminal } from "./diff.js";

function argVal(args: string[], flag: string): string | undefined {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
}

function main(): void {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("-h") || args.includes("--help")) {
    console.log(`modeldiff v0.1.0 — Compare baseline vs candidate LLM run JSONL files for quality, latency & cost regressions

Usage:
  modeldiff <baseline.jsonl> <candidate.jsonl> [--max-regressions 0] [--ci] [--markdown] [--json]
  modeldiff --demo [--markdown] [--json]`);
    return;
  }

  const isJson = args.includes("--json");
  const isMarkdown = args.includes("--markdown");
  const isCi = args.includes("--ci");

  if (args.includes("--demo")) {
    const demo = buildDemoRuns();
    const report = compareModelRuns(demo.baseline, demo.candidate, {
      baselineName: "claude-3-7-sonnet",
      candidateName: "claude-sonnet-4",
    });
    console.log(isJson ? JSON.stringify(report, null, 2) : isMarkdown ? renderModelDiffMarkdown(report) : renderModelDiffTerminal(report));
    return;
  }

  const flagsWithValues = new Set(["--max-regressions"]);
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

  console.log(isJson ? JSON.stringify(report, null, 2) : isMarkdown ? renderModelDiffMarkdown(report) : renderModelDiffTerminal(report));

  const maxRegRaw = argVal(args, "--max-regressions");
  const maxReg = maxRegRaw && Number.isFinite(Number(maxRegRaw)) ? Number(maxRegRaw) : 0;
  if (isCi && report.regressedIds.length > maxReg) {
    process.exitCode = 1;
  }
}

main();

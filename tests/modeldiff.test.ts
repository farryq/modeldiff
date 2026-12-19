import { describe, expect, it } from "vitest";
import { buildDemoRuns, compareModelRuns, renderModelDiffMarkdown } from "../src/index.js";

describe("modeldiff v0.1.0", () => {
  it("detects upgrade verdict, pass-rate/latency/cost deltas, and renders Markdown table", () => {
    const { baseline, candidate } = buildDemoRuns();
    const report = compareModelRuns(baseline, candidate, {
      baselineName: "old-model",
      candidateName: "new-model",
    });

    expect(report.verdict).toBe("upgrade");
    expect(report.improvedIds).toEqual(["p3"]);
    expect(report.regressedIds).toHaveLength(0);
    expect(report.candidateP95Ms).toBeLessThan(report.baselineP95Ms);
    expect(report.costDeltaUsd).toBeLessThan(0);

    const md = renderModelDiffMarkdown(report);
    expect(md).toContain("### ⚖️ modeldiff Report");
    expect(md).toContain("UPGRADE");
  });
});

import { describe, expect, it } from "vitest";
import { buildDemoRuns, compareModelRuns, renderModelDiffHtml } from "../src/index.js";

describe("modeldiff v0.2.0 — HTML dashboard", () => {
  it("renders XSS-safe dark-mode HTML comparison report", () => {
    const { baseline, candidate } = buildDemoRuns();
    const report = compareModelRuns(baseline, candidate, {
      baselineName: "base-<script>",
      candidateName: "cand",
    });
    const html = renderModelDiffHtml(report, "Diff <script>x</script>");
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("Improved Prompts");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});

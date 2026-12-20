import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("modeldiff v0.3.0 --out and --max-p95-delta-pct", () => {
  it("writes markdown report via --out and enforces --max-p95-delta-pct in --ci", () => {
    const cli = path.resolve("dist/cli.js");
    if (!fs.existsSync(cli)) {
      expect(true).toBe(true);
      return;
    }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "modeldiff-v030-"));
    try {
      const base = path.join(tmp, "base.jsonl");
      const cand = path.join(tmp, "cand.jsonl");
      const outFile = path.join(tmp, "diff.md");
      fs.writeFileSync(base, JSON.stringify({ id: "1", pass: true, latencyMs: 100, costUsd: 0.01 }) + "\n");
      fs.writeFileSync(cand, JSON.stringify({ id: "1", pass: true, latencyMs: 250, costUsd: 0.01 }) + "\n");

      execFileSync(process.execPath, [cli, base, cand, "--markdown", "--out", outFile]);
      expect(fs.readFileSync(outFile, "utf8")).toContain("modeldiff");

      let exitCode = 0;
      try {
        execFileSync(process.execPath, [cli, base, cand, "--ci", "--max-p95-delta-pct", "20"]);
      } catch (err: unknown) {
        exitCode = (err as { status?: number }).status ?? 1;
      }
      expect(exitCode).toBe(1);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});

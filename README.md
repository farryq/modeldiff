# modeldiff

[![npm version](https://img.shields.io/npm/v/@farryq/modeldiff.svg)](https://www.npmjs.com/package/@farryq/modeldiff)
[![CI](https://github.com/farryq/modeldiff/actions/workflows/ci.yml/badge.svg)](https://github.com/farryq/modeldiff/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Zero-dependency **LLM model upgrade & output regression comparator** — diff `baseline.jsonl` vs `candidate.jsonl` runs for pass-rate delta, JSON-validity rate, P50/P95 latency, token & USD cost delta, and exact regressed/improved prompt IDs in CI.

## Quick Start

```bash
# Compare two model runs and fail CI if any prompt regressed
npx @farryq/modeldiff baseline.jsonl candidate.jsonl --max-regressions 0 --ci --markdown

# Run built-in demo
npx @farryq/modeldiff --demo
```

## GitHub Actions

```yaml
- uses: farryq/modeldiff@v0.4.0
  with:
    baseline: baseline.jsonl
    candidate: candidate.jsonl
    max-regressions: "0"
    markdown-summary: "true"
```

## License

MIT © farryq

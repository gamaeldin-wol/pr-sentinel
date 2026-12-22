# PR Sentinel

**AI pull-request review with structured, severity-tagged findings.**

PR Sentinel is a small GitHub Action that reviews a pull request diff and posts a
single review comment with findings grouped by severity. It is built as a
portfolio demo: the point is not just the LLM call, but the review contract, the
guardrails, and the evaluation harness around it.

> **Status: v0.1 demo scaffold.** Local review, the offline heuristic provider,
> unit tests, and the replay evaluation harness work. The GitHub Action path is
> implemented but has not yet been exercised against a live pull request in this
> repository. This is not a production code-review system.

---

## Why this exists

Most "AI code review" demos are a prompt wrapped around a diff. That is not
enough to trust in a real repository. PR Sentinel focuses on the parts that make
the output usable:

- **A typed review contract.** Every finding has a file, line, severity,
  category, message, suggested fix, and confidence.
- **High-signal output.** The prompt asks for a small number of concrete findings
  instead of a wall of generic advice.
- **Untrusted input handling.** The diff is labeled as untrusted data and the
  model is told to ignore instructions inside it.
- **A deterministic eval harness.** Seeded Python and TypeScript review cases
  make regressions visible.
- **A safe CI posture.** The workflow has read-only repository access and
  `pull-requests: write` only; the bot never approves or merges a PR.

It is intentionally a **demo**, not a replacement for human review.

---

## Demo output

Run the offline demo with no API key:

```powershell
npm run dev -- fixtures/sample.diff
```

```json
{
  "provider": "heuristic-demo",
  "summary": "The offline heuristic found potential issues. Use a model for a real review.",
  "findings": [
    {
      "file": "app/users.py",
      "line": 11,
      "severity": "critical",
      "category": "security",
      "message": "A SQL query is built with string interpolation.",
      "suggestion": "Use a parameterized query with bound values.",
      "confidence": 0.85
    },
    {
      "file": "src/config.ts",
      "line": 2,
      "severity": "critical",
      "category": "security",
      "message": "A credential-like value appears to be committed.",
      "suggestion": "Move the value to an environment variable or secret.",
      "confidence": 0.8
    }
  ]
}
```

With an API key, the same command uses the model provider and returns the same
review contract.

---

## Quick start

```powershell
npm install
npm run build
npm test
npm run eval
npm run dev -- fixtures/sample.diff
```

- `npm test` runs the prompt, diff-filtering, provider, review-formatting, and metric tests.
- `npm run eval` runs the replay fixtures. It is deterministic and costs nothing.
- `npm run dev -- <diff>` runs the local reviewer. Without `OPENAI_API_KEY`, it
  uses the offline heuristic provider.

To run a real model review:

```powershell
$env:OPENAI_API_KEY = "sk-..."
$env:OPENAI_MODEL = "gpt-4.1-mini"
npm run dev -- fixtures/sample.diff
```

`OPENAI_BASE_URL` is supported for OpenAI-compatible gateways.

---

## Evaluation

The replay fixtures cover:

| Case | Language | Expected finding |
|---|---|---|
| `python-sql-injection` | Python | SQL injection via f-string |
| `typescript-missing-await` | TypeScript | Missing `await` on `fetch` |
| `python-bare-except` | Python | Swallowed exception |
| `typescript-hardcoded-secret` | TypeScript | Committed API key |
| `python-test-without-assertion` | Python | Test with no assertion |
| `typescript-unvalidated-any` | TypeScript | Unvalidated `any` payload |

Current replay result:

```text
Overall: TP=4 FP=2 FN=2 precision=0.67 recall=0.67 F1=0.67
```

**This is a synthetic replay result, not a model benchmark.** The `actual` arrays
in `fixtures/eval/*.json` are hand-written to exercise the harness. Replace them
with a real model run before quoting metrics:

```powershell
$env:OPENAI_API_KEY = "sk-..."
npm run eval
```

The matching rule is deliberately simple: same file, same category, and line
within five. Tune `src/metrics.ts` once the rubric is stable.

---

## GitHub Action

The repository includes `.github/workflows/ai-review.yml`. To use the action in
this repository:

1. Add `OPENAI_API_KEY` as a repository secret.
2. Open a pull request.
3. The workflow builds the action and posts a `PR Sentinel review` comment.

Minimal workflow:

```yaml
name: PR Sentinel
on:
  pull_request:
    types: [opened, synchronize, reopened]

permissions:
  contents: read
  pull-requests: write

jobs:
  review:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: ./
        with:
          api-key: ${{ secrets.OPENAI_API_KEY }}
          model: gpt-4.1-mini
```

The workflow checks out the base branch for the action code and never executes the
pull request's code. The action only reads the diff through the GitHub API and posts
a review comment.

---

## Architecture

```text
GitHub pull_request event
        │
        ▼
GitHub Action (TypeScript)
  ├─ pull request metadata + changed files
  ├─ filter lockfiles, generated files, vendor, dist
  ├─ build a bounded diff
  ├─ provider
  │    ├─ OpenAI-compatible model (structured JSON)
  │    ├─ replay provider (eval)
  │    └─ offline heuristic provider (demo/tests)
  ├─ validate the review with Zod
  └─ post one review comment with severity-tagged findings
```

Key files:

```text
src/
  diff.ts       diff filtering and size budget
  prompt.ts     system prompt and untrusted-diff wrapper
  provider.ts   model, replay, and offline heuristic providers
  metrics.ts    precision/recall/F1 for the eval harness
  github.ts     GitHub Action entry and review formatting
  local.ts      local demo CLI
  eval.ts       replay/live evaluation runner
fixtures/
  sample.diff   local demo input
  eval/         seeded Python and TypeScript review cases
```

---

## Security and trust model

- The pull request diff is **untrusted data**. It is wrapped in explicit markers
  and the system prompt says to ignore instructions inside it.
- The workflow has `contents: read` and `pull-requests: write`; it does not
  approve, merge, or push.
- Lockfiles, generated files, vendored dependencies, and build output are skipped
  before the diff reaches the model.
- The diff is capped at 60,000 characters. Truncation is reported in the review.
- The model output is validated with Zod before it is posted.
- No API key, token, or repository secret is committed.
- `npm audit --omit=dev` is clean for runtime dependencies.

**Known gaps:** prompt injection detection is heuristic, not a guarantee. The
reviewer can still miss bugs or produce false positives. It is a first-pass
assistant, not an authority.

---

## Limitations and roadmap

Current limitations:

- Posts one review comment; inline line-level comments are not mapped yet.
- Single reviewer, not a multi-agent security/quality/test panel.
- Replay eval is synthetic; a live model run is still needed.
- No cost or latency dashboard yet.
- The GitHub Action path needs a real pull-request test.

Next:

1. Add inline comments with safe diff-position mapping.
2. Add Python and TypeScript rule packs with separate prompts.
3. Run a live eval and record real precision/recall, cost, and latency.
4. Add a Slack summary for critical findings.
5. Add a small dashboard for findings by category and model version.

---

## What this demonstrates

- TypeScript and GitHub Actions.
- GitHub REST API integration and PR review workflows.
- Structured LLM outputs with Zod validation.
- Prompt-injection-aware review design.
- Evaluation harness with precision, recall, and F1.
- CI permissions and a non-mutating security posture.

Built as the first demo in a three-demo portfolio:
**PR Sentinel → PolicyLens → TriagePilot**.

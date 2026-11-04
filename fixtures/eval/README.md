# Evaluation fixtures

Each JSON file contains a small pull-request diff, the findings a senior reviewer
would expect, and an optional `actual` array used by `npm run eval -- --replay`.

The `actual` arrays are **synthetic replay outputs** included to exercise the
harness without spending API credits. They are not a model benchmark. Before
quoting metrics on a resume or README, replace them with a real run:

```powershell
$env:OPENAI_API_KEY = "sk-..."
npm run build
npm run eval
```

The harness matches a finding when the file and category are the same and the
line is within five lines. Tune `src/metrics.ts` once the review rubric is stable.

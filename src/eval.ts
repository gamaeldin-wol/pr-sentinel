import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { computeMetrics } from "./metrics.js";
import { getProvider } from "./provider.js";
import { FindingSchema, type Finding } from "./types.js";

interface EvalCase {
  name: string;
  title: string;
  body?: string;
  diff: string;
  expected: Finding[];
  actual?: Finding[];
}

const replay =
  process.argv.includes("--replay") ||
  (!process.env.OPENAI_API_KEY &&
    process.env.PR_SENTINEL_PROVIDER !== "heuristic");

const evalDir = resolve(process.cwd(), "fixtures/eval");
const files = (await readdir(evalDir)).filter((file) => file.endsWith(".json"));

if (files.length === 0) {
  throw new Error(`No evaluation fixtures found in ${evalDir}`);
}

const provider = getProvider();
const allExpected: Finding[] = [];
const allActual: Finding[] = [];

console.log(`PR Sentinel evaluation (${replay ? "replay fixtures" : provider.name})`);
console.log("");

for (const file of files.sort()) {
  const raw = await readFile(resolve(evalDir, file), "utf8");
  const testCase = JSON.parse(raw) as EvalCase;
  const expected = FindingSchema.array().parse(testCase.expected);

  let actual: Finding[];
  if (replay) {
    if (!testCase.actual) {
      console.log(`- ${testCase.name}: skipped (no replay output)`);
      continue;
    }
    actual = FindingSchema.array().parse(testCase.actual);
  } else {
    const result = await provider.review({
      title: testCase.title,
      body: testCase.body ?? "",
      diff: testCase.diff,
    });
    actual = result.findings;
  }

  const metrics = computeMetrics(expected, actual);
  allExpected.push(...expected);
  allActual.push(...actual);

  console.log(
    `- ${testCase.name}: TP=${metrics.tp} FP=${metrics.fp} FN=${metrics.fn} ` +
      `P=${metrics.precision.toFixed(2)} R=${metrics.recall.toFixed(2)} F1=${metrics.f1.toFixed(2)}`,
  );
}

const overall = computeMetrics(allExpected, allActual);
console.log("");
console.log(
  `Overall: TP=${overall.tp} FP=${overall.fp} FN=${overall.fn} ` +
    `precision=${overall.precision.toFixed(2)} recall=${overall.recall.toFixed(2)} F1=${overall.f1.toFixed(2)}`,
);

if (replay) {
  console.log("");
  console.log(
    "Replay fixtures are synthetic outputs used to exercise the harness. " +
      "Replace them with a real model run before quoting metrics.",
  );
}

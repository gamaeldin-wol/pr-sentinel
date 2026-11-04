import type { Finding } from "./types.js";

export interface Metrics {
  tp: number;
  fp: number;
  fn: number;
  precision: number;
  recall: number;
  f1: number;
}

export function findingMatches(expected: Finding, actual: Finding): boolean {
  if (expected.file !== actual.file) return false;
  if (expected.category !== actual.category) return false;
  if (expected.line === null || actual.line === null) return true;
  return Math.abs(expected.line - actual.line) <= 5;
}

export function computeMetrics(
  expected: Finding[],
  actual: Finding[],
): Metrics {
  const unmatched = [...actual];
  let tp = 0;

  for (const item of expected) {
    const index = unmatched.findIndex((candidate) =>
      findingMatches(item, candidate),
    );
    if (index >= 0) {
      tp += 1;
      unmatched.splice(index, 1);
    }
  }

  const fp = unmatched.length;
  const fn = expected.length - tp;
  const precision = tp + fp === 0 ? 0 : tp / (tp + fp);
  const recall = tp + fn === 0 ? 0 : tp / (tp + fn);
  const f1 =
    precision + recall === 0
      ? 0
      : (2 * precision * recall) / (precision + recall);

  return { tp, fp, fn, precision, recall, f1 };
}

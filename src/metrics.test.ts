import { describe, expect, it } from "vitest";
import { computeMetrics, findingMatches } from "./metrics.js";
import type { Finding } from "./types.js";

const base: Finding = {
  file: "src/app.ts",
  line: 10,
  severity: "warning",
  category: "bug",
  message: "Missing await",
  suggestion: null,
  confidence: 0.8,
};

describe("finding matching", () => {
  it("matches the same file/category within five lines", () => {
    expect(findingMatches(base, { ...base, line: 14 })).toBe(true);
    expect(findingMatches(base, { ...base, line: 16 })).toBe(false);
  });

  it("does not match a different category", () => {
    expect(findingMatches(base, { ...base, category: "clarity" })).toBe(false);
  });
});

describe("metrics", () => {
  it("computes precision, recall, and F1", () => {
    const expected = [base, { ...base, line: 20, category: "test" }];
    const actual = [
      base,
      { ...base, line: 40, category: "performance" },
      { ...base, line: 50, category: "security" },
    ];

    const metrics = computeMetrics(expected, actual);

    expect(metrics.tp).toBe(1);
    expect(metrics.fp).toBe(2);
    expect(metrics.fn).toBe(1);
    expect(metrics.precision).toBeCloseTo(1 / 3);
    expect(metrics.recall).toBeCloseTo(1 / 2);
  });
});

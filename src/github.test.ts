import { describe, expect, it } from "vitest";
import { formatReview } from "./github.js";
import type { ReviewResult } from "./types.js";

describe("formatReview", () => {
  it("orders findings by severity and includes file locations", () => {
    const result: ReviewResult = {
      summary: "Two findings.",
      findings: [
        {
          file: "src/a.ts",
          line: 10,
          severity: "nitpick",
          category: "clarity",
          message: "Minor naming issue.",
          suggestion: null,
          confidence: 0.4,
        },
        {
          file: "src/b.ts",
          line: null,
          severity: "critical",
          category: "security",
          message: "Secret committed.",
          suggestion: "Use an environment variable.",
          confidence: 0.9,
        },
      ],
    };

    const body = formatReview(result);

    expect(body).toContain("src/a.ts:10");
    expect(body).toContain("src/b.ts");
    expect(body.indexOf("[critical]")).toBeLessThan(
      body.indexOf("[nitpick]"),
    );
  });
});

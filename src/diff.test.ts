import { describe, expect, it } from "vitest";
import { buildDiff, selectReviewableFiles } from "./diff.js";

describe("diff filtering", () => {
  it("drops lockfiles, generated files, and files without a patch", () => {
    const files = selectReviewableFiles([
      { filename: "src/app.ts", patch: "+const x = 1;" },
      { filename: "package-lock.json", patch: "+{}" },
      { filename: "dist/app.js", patch: "+x" },
      { filename: "src/generated/client.ts", patch: "+x" },
      { filename: "src/no-patch.ts" },
    ]);

    expect(files.map((file) => file.filename)).toEqual(["src/app.ts"]);
  });

  it("truncates when the diff is larger than the budget", () => {
    const result = buildDiff(
      [
        { filename: "a.ts", patch: "a".repeat(20) },
        { filename: "b.ts", patch: "b".repeat(20) },
      ],
      30,
    );

    expect(result.truncated).toBe(true);
    expect(result.diff).toContain("a.ts");
    expect(result.diff).not.toContain("b.ts");
  });
});

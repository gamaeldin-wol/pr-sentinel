import { readFile } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";
import { createHeuristicProvider, getProvider } from "./provider.js";

describe("heuristic provider", () => {
  it("finds the SQL injection and committed secret in the sample diff", async () => {
    const diff = await readFile("fixtures/sample.diff", "utf8");
    const result = await createHeuristicProvider().review({
      title: "Sample change",
      body: "",
      diff,
    });

    expect(result.findings).toHaveLength(2);
    expect(result.findings.map((finding) => finding.category)).toEqual([
      "security",
      "security",
    ]);
    expect(result.findings[0]?.file).toBe("app/users.py");
    expect(result.findings[1]?.file).toBe("src/config.ts");
  });

  it("returns no findings for a clean diff", async () => {
    const result = await createHeuristicProvider().review({
      title: "Typed helper",
      body: "",
      diff: "# src/util.ts\n@@ -1,1 +1,2 @@\n+export const add = (a: number, b: number) => a + b;",
    });

    expect(result.findings).toEqual([]);
  });
});

describe("provider selection", () => {
  const originalKey = process.env.OPENAI_API_KEY;
  const originalProvider = process.env.PR_SENTINEL_PROVIDER;

  afterEach(() => {
    if (originalKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = originalKey;
    if (originalProvider === undefined) delete process.env.PR_SENTINEL_PROVIDER;
    else process.env.PR_SENTINEL_PROVIDER = originalProvider;
  });

  it("falls back to the heuristic provider when no API key is configured", () => {
    delete process.env.OPENAI_API_KEY;
    delete process.env.PR_SENTINEL_PROVIDER;

    expect(getProvider().name).toBe("heuristic-demo");
  });

  it("supports an explicit heuristic override even when a key is present", () => {
    process.env.OPENAI_API_KEY = "test-key-not-used";
    process.env.PR_SENTINEL_PROVIDER = "heuristic";

    expect(getProvider().name).toBe("heuristic-demo");
  });
});

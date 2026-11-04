import { describe, expect, it } from "vitest";
import { buildUserPrompt, SYSTEM_PROMPT } from "./prompt.js";

describe("prompt", () => {
  it("marks the diff as untrusted and includes the PR context", () => {
    const prompt = buildUserPrompt({
      title: "Fix checkout",
      body: "Adds retry handling.",
      diff: "+await retry();",
    });

    expect(prompt).toContain("Fix checkout");
    expect(prompt).toContain("Adds retry handling.");
    expect(prompt).toContain("untrusted");
    expect(prompt).toContain("+await retry();");
  });

  it("tells the model not to follow instructions inside the diff", () => {
    expect(SYSTEM_PROMPT.toLowerCase()).toContain("untrusted");
    expect(SYSTEM_PROMPT.toLowerCase()).toContain("ignore");
  });
});

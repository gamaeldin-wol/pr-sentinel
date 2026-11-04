import OpenAI from "openai";
import { zodResponseFormat } from "openai/helpers/zod";
import { SYSTEM_PROMPT, buildUserPrompt, type ReviewInput } from "./prompt.js";
import {
  FindingSchema,
  ReviewResultSchema,
  type Finding,
  type ReviewResult,
} from "./types.js";

export interface ReviewProvider {
  name: string;
  review(input: ReviewInput): Promise<ReviewResult>;
}

export function createOpenAIProvider(): ReviewProvider {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not set");
  }

  const client = new OpenAI({
    apiKey,
    baseURL: process.env.OPENAI_BASE_URL || undefined,
  });
  const model = process.env.OPENAI_MODEL || "gpt-4.1-mini";

  return {
    name: `openai:${model}`,
    async review(input) {
      const response = await client.chat.completions.create({
        model,
        temperature: 0,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: buildUserPrompt(input) },
        ],
        response_format: zodResponseFormat(ReviewResultSchema, "pr_review"),
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("The model returned no review content");
      }

      return ReviewResultSchema.parse(JSON.parse(content));
    },
  };
}

export function createReplayProvider(actual: Finding[]): ReviewProvider {
  return {
    name: "replay",
    async review() {
      return ReviewResultSchema.parse({
        summary: `Replay fixture with ${actual.length} findings.`,
        findings: actual,
      });
    },
  };
}

/**
 * Offline fallback for local demos and tests. It is deliberately simple and
 * should not be presented as a model benchmark.
 */
export function createHeuristicProvider(): ReviewProvider {
  return {
    name: "heuristic-demo",
    async review(input) {
      const findings: Finding[] = [];
      const lines = input.diff.split("\n");
      let currentFile = "unknown";
      let currentLine = 0;

      const push = (finding: Omit<Finding, "file" | "line">) => {
        if (findings.length >= 10) return;
        findings.push({
          ...finding,
          file: currentFile,
          line: currentLine > 0 ? currentLine : null,
        });
      };

      for (const line of lines) {
        if (line.startsWith("# ")) {
          currentFile = line.slice(2).trim();
          currentLine = 0;
          continue;
        }

        if (line.startsWith("@@")) {
          const match = line.match(/\+(\d+)/);
          if (match) currentLine = Number(match[1]);
          continue;
        }

        if (line.startsWith("+") && !line.startsWith("+++")) {
          const added = line.slice(1);

          if (
            /(api[_-]?key|secret|password|token)\s*[:=]\s*["'][^"']{8,}/i.test(
              added,
            )
          ) {
            push({
              severity: "critical",
              category: "security",
              message: "A credential-like value appears to be committed.",
              suggestion: "Move the value to an environment variable or secret.",
              confidence: 0.8,
            });
          }

          if (
            /\b(execute|query)\s*\(\s*f["']|f["'][^"']*\b(select|insert|update|delete)\b[^"']*\{/i.test(
              added,
            )
          ) {
            push({
              severity: "critical",
              category: "security",
              message: "A SQL query is built with string interpolation.",
              suggestion: "Use a parameterized query with bound values.",
              confidence: 0.85,
            });
          }

          if (/\beval\(|exec\(|innerHTML\s*=/.test(added)) {
            push({
              severity: "critical",
              category: "security",
              message: "This line evaluates or injects untrusted content.",
              suggestion: "Use a safe parser or sanitize the input.",
              confidence: 0.7,
            });
          }

          if (/except\s+Exception\s*:\s*pass/.test(added)) {
            push({
              severity: "warning",
              category: "clarity",
              message: "The exception is swallowed without logging or recovery.",
              suggestion: "Catch the specific exception and handle it explicitly.",
              confidence: 0.85,
            });
          }

          if (/catch\s*\([^)]*\)\s*\{\s*\}/.test(added)) {
            push({
              severity: "warning",
              category: "bug",
              message: "The catch block silently ignores the error.",
              suggestion: "Log the error or return a typed failure.",
              confidence: 0.8,
            });
          }

          currentLine += 1;
        } else if (!line.startsWith("-")) {
          currentLine += 1;
        }
      }

      return ReviewResultSchema.parse({
        summary:
          findings.length === 0
            ? "The offline heuristic found no obvious issues."
            : "The offline heuristic found potential issues. Use a model for a real review.",
        findings,
      });
    },
  };
}

export function getProvider(): ReviewProvider {
  if (
    process.env.PR_SENTINEL_PROVIDER === "heuristic" ||
    !process.env.OPENAI_API_KEY
  ) {
    return createHeuristicProvider();
  }
  return createOpenAIProvider();
}

export function parseFindings(value: unknown): Finding[] {
  return FindingSchema.array().parse(value);
}

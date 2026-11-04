import * as core from "@actions/core";
import * as github from "@actions/github";
import { buildDiff, selectReviewableFiles } from "./diff.js";
import { getProvider } from "./provider.js";
import type { ReviewResult, Severity } from "./types.js";

const SEVERITY_ORDER: Record<Severity, number> = {
  critical: 0,
  warning: 1,
  nitpick: 2,
};

export function formatReview(result: ReviewResult): string {
  const lines: string[] = [
    "## PR Sentinel review",
    "",
    result.summary,
    "",
  ];

  if (result.findings.length === 0) {
    lines.push("No findings.");
    return lines.join("\n");
  }

  const sorted = [...result.findings].sort(
    (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity],
  );

  for (const finding of sorted) {
    const location = finding.line
      ? `${finding.file}:${finding.line}`
      : finding.file;
    lines.push(
      `### [${finding.severity}] ${finding.category} — \`${location}\``,
    );
    lines.push(finding.message);
    if (finding.suggestion) {
      lines.push(`> Suggested fix: ${finding.suggestion}`);
    }
    lines.push(
      `_Confidence: ${Math.round(finding.confidence * 100)}%_`,
      "",
    );
  }

  return lines.join("\n");
}

export async function runAction(): Promise<void> {
  const token = process.env.GITHUB_TOKEN || core.getInput("github-token");
  if (!token) {
    throw new Error("GITHUB_TOKEN is required");
  }

  const octokit = github.getOctokit(token);
  const { owner, repo } = github.context.repo;
  const pull = github.context.payload.pull_request;

  if (!pull) {
    throw new Error("PR Sentinel must run on a pull_request event");
  }

  const pull_number = pull.number;
  const files = await octokit.paginate(octokit.rest.pulls.listFiles, {
    owner,
    repo,
    pull_number,
    per_page: 100,
  });

  const reviewable = selectReviewableFiles(
    files.map((file) => ({
      filename: file.filename,
      patch: file.patch,
      status: file.status,
    })),
  );

  if (reviewable.length === 0) {
    core.info("No reviewable files found.");
    core.setOutput("findings-count", 0);
    return;
  }

  const { diff, truncated } = buildDiff(reviewable);
  if (truncated) {
    core.warning("The diff was truncated; only the first files were reviewed.");
  }

  const provider = getProvider();
  core.info(
    `Reviewing ${reviewable.length} file(s) with ${provider.name}`,
  );

  const result = await provider.review({
    title: pull.title,
    body: pull.body ?? "",
    diff,
  });

  const body =
    formatReview(result) +
    (truncated ? "\n\n> Diff truncated for this review.\n" : "");

  await octokit.rest.pulls.createReview({
    owner,
    repo,
    pull_number,
    event: "COMMENT",
    body,
  });

  core.setOutput("findings-count", result.findings.length);
  core.info(`Posted ${result.findings.length} finding(s).`);
}

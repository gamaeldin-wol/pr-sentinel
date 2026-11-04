export interface PullFile {
  filename: string;
  patch?: string;
  status?: string;
}

const IGNORED_PATTERNS: RegExp[] = [
  /(^|\/)(node_modules|vendor|dist|build|coverage|\.next)\//i,
  /\.(lock|snap)$/i,
  /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|uv\.lock|poetry\.lock|Cargo\.lock)$/i,
  /\.(min\.js|min\.css)$/i,
  /(^|\/)generated\//i,
];

export function isReviewable(file: PullFile): boolean {
  if (!file.patch) return false;
  return !IGNORED_PATTERNS.some((pattern) => pattern.test(file.filename));
}

export function selectReviewableFiles(files: PullFile[]): PullFile[] {
  return files.filter(isReviewable);
}

export function buildDiff(
  files: PullFile[],
  maxChars = 60_000,
): { diff: string; truncated: boolean } {
  const parts: string[] = [];
  let used = 0;
  let truncated = false;

  for (const file of files) {
    const part = `# ${file.filename}\n${file.patch ?? ""}`;
    if (used + part.length > maxChars) {
      truncated = true;
      break;
    }
    parts.push(part);
    used += part.length;
  }

  return { diff: parts.join("\n\n"), truncated };
}

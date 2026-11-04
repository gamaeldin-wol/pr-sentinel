import { z } from "zod";

export const SeveritySchema = z.enum(["critical", "warning", "nitpick"]);
export const CategorySchema = z.enum([
  "bug",
  "security",
  "test",
  "performance",
  "clarity",
]);

export const FindingSchema = z.object({
  file: z.string().min(1),
  line: z.number().int().positive().nullable(),
  severity: SeveritySchema,
  category: CategorySchema,
  message: z.string().min(1).max(500),
  suggestion: z.string().max(500).nullable(),
  confidence: z.number().min(0).max(1),
});

export const ReviewResultSchema = z.object({
  summary: z.string().min(1).max(1000),
  findings: z.array(FindingSchema).max(10),
});

export type Severity = z.infer<typeof SeveritySchema>;
export type Category = z.infer<typeof CategorySchema>;
export type Finding = z.infer<typeof FindingSchema>;
export type ReviewResult = z.infer<typeof ReviewResultSchema>;

export function emptyReview(summary = "No reviewable changes found."): ReviewResult {
  return { summary, findings: [] };
}

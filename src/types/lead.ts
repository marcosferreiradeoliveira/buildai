export type { LeadImplementationIdea, LeadSolutionCase } from "../lib/leadWebsiteExtract";

export type LeadPageStatus = "draft" | "published";

export type LeadGoalConfidence = "high" | "low" | "none";

export type LeadPageConfig = {
  id: string;
  slug: string;
  segmentSlug: string;
  companyName: string;
  city?: string;
  primaryGoal?: string;
  /** Quando o objetivo veio de inferência fraca ou ficou vazio. */
  needsReview?: boolean;
  goalConfidence?: LeadGoalConfidence;
  websiteUrl?: string;
  solutionCases?: LeadSolutionCase[];
  implementationIdeas?: LeadImplementationIdea[];
  /** Rascunho não aparece em /lp (404). Só published é público. */
  status: LeadPageStatus;
  createdAt: string;
  publishedAt?: string;
};

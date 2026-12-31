import { z } from "zod";

export const phoneRegex = /^(?:\+?91[\s-]?)?[6-9]\d{9}$|^\+[1-9]\d{7,14}$/;

export const signupSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Enter a valid email address").max(160),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
  phone: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v.replace(/[\s()-]/g, "") : ""))
    .refine(
      (v) => !v || phoneRegex.test(v),
      "Enter a valid Indian (10-digit) or international (+countrycode) mobile number"
    ),
  signupSource: z.string().trim().max(40).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(160),
  password: z.string().min(1, "Password is required").max(128),
});

export const remotePreferenceSchema = z.enum(["REMOTE", "HYBRID", "ONSITE", "ANY"]);

export const candidateProfileUpdateSchema = z.object({
  fullName: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  email: z.string().trim().max(160).optional(),
  linkedinUrl: z.string().trim().max(300).optional(),
  githubUrl: z.string().trim().max(300).optional(),
  portfolioUrl: z.string().trim().max(300).optional(),
  currentLocation: z.string().trim().max(120).optional(),
  preferredLocations: z.array(z.string().trim().max(80)).max(20).optional(),
  remotePreference: remotePreferenceSchema.optional(),
  expectedSalary: z.string().trim().max(80).optional(),
  noticePeriod: z.string().trim().max(80).optional(),
  targetRoles: z.array(z.string().trim().max(100)).max(15).optional(),
});

export const resumeAnalysisSchema = z.object({
  fullName: z.string().default(""),
  email: z.string().default(""),
  phone: z.string().default(""),
  linkedinUrl: z.string().default(""),
  githubUrl: z.string().default(""),
  portfolioUrl: z.string().default(""),
  location: z.string().default(""),
  summary: z.string().default(""),
  yearsOfExperience: z.number().min(0).max(50).default(0),
  seniority: z.enum(["Intern", "Junior", "Mid", "Senior", "Lead"]).default("Mid"),
  primaryTitle: z.string().default("Software Engineer"),
  targetTitles: z.array(z.string()).default([]),
  coreSkills: z.array(z.string()).default([]),
  frameworks: z.array(z.string()).default([]),
  tools: z.array(z.string()).default([]),
  domains: z.array(z.string()).default([]),
  preferredLocations: z.array(z.string()).default([]),
  remoteCue: z.enum(["REMOTE", "HYBRID", "ONSITE", "ANY"]).default("ANY"),
  salaryCue: z.string().default(""),
  education: z
    .array(
      z.object({
        degree: z.string().default(""),
        institution: z.string().default(""),
        year: z.string().default(""),
      })
    )
    .default([]),
  certifications: z.array(z.string()).default([]),
  projects: z
    .array(
      z.object({
        name: z.string().default(""),
        description: z.string().default(""),
        tech: z.array(z.string()).default([]),
      })
    )
    .default([]),
  highlights: z.array(z.string()).default([]),
  atsScore: z.number().min(0).max(100).default(70),
  strengths: z.array(z.string()).default([]),
  skillGaps: z.array(z.string()).default([]),
  searchKeywords: z.array(z.string()).default([]),
});

export type ResumeAnalysis = z.infer<typeof resumeAnalysisSchema>;

export const discoverJobsSchema = z.object({
  roleOverride: z.string().trim().max(120).optional(),
  location: z.string().trim().max(120).optional(),
  workMode: z.enum(["ANY", "REMOTE", "HYBRID", "ONSITE"]).default("ANY"),
  experienceLevel: z.enum(["ANY", "Intern", "Junior", "Mid", "Senior", "Lead"]).default("ANY"),
  minMatchScore: z.number().min(0).max(100).default(40),
  includePublicApis: z.boolean().default(true),
  includeGeminiSearch: z.boolean().default(true),
  maxJobs: z.number().min(5).max(40).default(24),
});

export const approveJobsSchema = z.object({
  jobIds: z.array(z.string().min(1)).optional(),
  approved: z.boolean().default(true),
  minMatchScore: z.number().min(0).max(100).optional(),
});

export const applicationStatusSchema = z.enum([
  "QUEUED",
  "IN_PROGRESS",
  "APPLIED",
  "MANUAL_REQUIRED",
  "SKIPPED",
  "FAILED",
]);

export type ApplicationStatus = z.infer<typeof applicationStatusSchema>;

export const applicationMethodSchema = z.enum(["PLAYWRIGHT_ASSISTED", "GUIDED_MANUAL"]);

export const queueActionSchema = z.object({
  sessionId: z.string().min(1).optional(),
  jobId: z.string().min(1).optional(),
  action: z.enum([
    "NEXT",
    "PREV",
    "PAUSE",
    "RESUME",
    "STOP",
    "MARK_APPLIED",
    "SKIP",
    "MANUAL_REQUIRED",
    "FAILED",
  ]),
  notes: z.string().max(1000).optional(),
  method: applicationMethodSchema.optional(),
  tailoredCoverLetter: z.string().max(8000).optional(),
  recruiterNote: z.string().max(2000).optional(),
  screenshotPath: z.string().max(400).optional(),
});

export const generateKitSchema = z.object({
  jobId: z.string().min(1),
  regenerate: z.boolean().optional(),
});

export const applicationKitSchema = z.object({
  coverLetter: z.string().min(20),
  recruiterNote: z.string().min(10),
  customAnswers: z
    .array(
      z.object({
        question: z.string(),
        answer: z.string(),
      })
    )
    .default([]),
});

export type ApplicationKit = z.infer<typeof applicationKitSchema>;

export const jobScoreItemSchema = z.object({
  index: z.number().int().min(0),
  matchScore: z.number().min(0).max(100),
  matchReason: z.string().max(280),
  matchedSkills: z.array(z.string()).max(12),
  missingSkills: z.array(z.string()).max(8),
});

export const jobBatchScoreSchema = z.object({
  scores: z.array(jobScoreItemSchema),
});

export function normalizeExternalUrl(raw: string): string | null {
  try {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const withProtocol =
      trimmed.startsWith("http://") || trimmed.startsWith("https://")
        ? trimmed
        : `https://${trimmed}`;
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    const trackingParams = [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
      "ref",
      "refId",
      "trackingId",
      "trk",
      "trkInfo",
      "gh_src",
      "source",
      "fbclid",
      "gclid",
    ];
    for (const key of trackingParams) {
      parsed.searchParams.delete(key);
    }
    // Reject obvious Google search redirect wrappers
    if (
      parsed.hostname.includes("google.") &&
      (parsed.pathname === "/url" || parsed.pathname === "/search")
    ) {
      return null;
    }
    return parsed.toString().replace(/\/$/, "");
  } catch {
    return null;
  }
}

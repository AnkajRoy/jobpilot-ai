import { GoogleGenAI, Type } from "@google/genai";
import {
  applicationKitSchema,
  jobBatchScoreSchema,
  normalizeExternalUrl,
  resumeAnalysisSchema,
  type ApplicationKit,
  type ResumeAnalysis,
} from "./validators";

const DEFAULT_MODEL = "gemini-2.5-flash";

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
}

export function hasGeminiKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

function getClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const retryable = /429|503|500|RESOURCE_EXHAUSTED|UNAVAILABLE|overloaded|timeout/i.test(msg);
      if (!retryable || attempt === maxAttempts) break;
      const delay = 600 * Math.pow(2, attempt - 1);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastError;
}

const KNOWN_SKILLS = [
  "TypeScript", "JavaScript", "Python", "Java", "Go", "Rust", "C++", "C#", "SQL",
  "React", "Next.js", "Vue", "Angular", "Node.js", "Express", "NestJS", "Django",
  "FastAPI", "Flask", "Spring Boot", "GraphQL", "REST APIs", "Tailwind CSS",
  "PostgreSQL", "MySQL", "MongoDB", "Redis", "Prisma", "Supabase", "Firebase",
  "Docker", "Kubernetes", "AWS", "GCP", "Google Cloud", "Cloud Run", "Azure",
  "Terraform", "GitHub Actions", "CI/CD", "Playwright", "Cypress", "Jest",
  "Gemini", "OpenAI", "LangChain", "RAG", "Machine Learning", "PyTorch", "TensorFlow",
  "Figma", "System Design", "Microservices", "Kafka",
];

function extractMatches(text: string, list: string[]): string[] {
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (const item of list) {
    const escaped = item.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i");
    if (regex.test(lower)) {
      found.push(item);
    }
  }
  return Array.from(new Set(found));
}

export function analyzeResumeHeuristic(rawText: string): ResumeAnalysis {
  const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = rawText.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4}/);
  const linkedinMatch = rawText.match(/https?:\/\/(?:www\.)?linkedin\.com\/in\/[^\s|,)]+/i);
  const githubMatch = rawText.match(/https?:\/\/(?:www\.)?github\.com\/[^\s|,)]+/i);
  const yearsMatch = rawText.match(/(\d+(?:\.\d+)?)\+?\s*(?:years?|yrs?)\s+(?:of\s+)?experience/i);
  const years = yearsMatch ? Math.min(40, parseFloat(yearsMatch[1])) : 2;

  const firstLine = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l.length > 2 && l.length < 50 && !l.includes("@") && !/http/i.test(l));

  const skills = extractMatches(rawText, KNOWN_SKILLS);
  const frameworks = skills.filter((s) =>
    ["React", "Next.js", "Vue", "Angular", "Node.js", "Express", "NestJS", "Django", "FastAPI", "Flask", "Spring Boot", "Tailwind CSS", "Prisma", "LangChain"].includes(s)
  );
  const tools = skills.filter((s) =>
    ["PostgreSQL", "MySQL", "MongoDB", "Redis", "Docker", "Kubernetes", "AWS", "GCP", "Google Cloud", "Cloud Run", "Azure", "Terraform", "GitHub Actions", "CI/CD", "Playwright", "Cypress", "Jest", "Figma"].includes(s)
  );
  const coreSkills = skills.filter((s) => !frameworks.includes(s) && !tools.includes(s));

  const seniority: ResumeAnalysis["seniority"] =
    years >= 8 ? "Lead" : years >= 4 ? "Senior" : years >= 2 ? "Mid" : years >= 0.8 ? "Junior" : "Intern";

  const hasQuantified = /\d+%|\$\d+|\d+k|\d+m/i.test(rawText);
  const hasLinks = Boolean(linkedinMatch || githubMatch);
  const atsScore = Math.min(
    94,
    Math.max(
      48,
      50 +
        Math.min(20, skills.length * 2) +
        (hasQuantified ? 12 : 0) +
        (hasLinks ? 8 : 0) +
        (rawText.length > 600 ? 4 : 0)
    )
  );

  const remoteCue: ResumeAnalysis["remoteCue"] = /\bremote\b/i.test(rawText)
    ? "REMOTE"
    : /\bhybrid\b/i.test(rawText)
      ? "HYBRID"
      : "ANY";

  const primaryTitle = /full[- ]?stack/i.test(rawText)
    ? `${seniority === "Mid" ? "" : seniority + " "}Full-Stack Engineer`.trim()
    : /front[- ]?end/i.test(rawText)
      ? `${seniority === "Mid" ? "" : seniority + " "}Frontend Engineer`.trim()
      : /back[- ]?end/i.test(rawText)
        ? `${seniority === "Mid" ? "" : seniority + " "}Backend Engineer`.trim()
        : /data\s+(?:scientist|engineer)/i.test(rawText)
          ? "Data Engineer"
          : /machine learning|ai engineer/i.test(rawText)
            ? "AI / ML Engineer"
            : `${seniority === "Mid" ? "" : seniority + " "}Software Engineer`.trim();

  const strengths: string[] = [];
  if (skills.length >= 6) strengths.push(`Detected ${skills.length} relevant technical skills and tools.`);
  if (hasQuantified) strengths.push("Includes measurable impact metrics (percentages, scale, or revenue).");
  if (hasLinks) strengths.push("Includes clickable professional profile links (LinkedIn/GitHub).");
  if (strengths.length === 0) strengths.push("Clear base resume text extracted and ready for matching.");

  const skillGaps: string[] = [];
  if (!hasQuantified) skillGaps.push("Add measurable metrics (e.g., latency reduced by X%, users served).");
  if (!tools.includes("Docker") && !tools.includes("Kubernetes")) {
    skillGaps.push("Highlight cloud deployment, Docker, or CI/CD experience if applicable.");
  }
  if (!githubMatch) skillGaps.push("Consider adding a GitHub or portfolio URL to boost recruiter conversion.");

  return {
    fullName: firstLine ?? "",
    email: emailMatch?.[0] ?? "",
    phone: phoneMatch?.[0]?.trim() ?? "",
    linkedinUrl: linkedinMatch?.[0] ?? "",
    githubUrl: githubMatch?.[0] ?? "",
    portfolioUrl: "",
    location: /bengaluru|bangalore/i.test(rawText)
      ? "Bengaluru, India"
      : /hyderabad/i.test(rawText)
        ? "Hyderabad, India"
        : /mumbai/i.test(rawText)
          ? "Mumbai, India"
          : /san francisco/i.test(rawText)
            ? "San Francisco, CA"
            : /new york/i.test(rawText)
              ? "New York, NY"
              : "",
    summary: rawText.slice(0, 260).replace(/\s+/g, " ").trim(),
    yearsOfExperience: years,
    seniority,
    primaryTitle,
    targetTitles: Array.from(
      new Set([
        primaryTitle,
        `${primaryTitle} (Remote)`,
        coreSkills.includes("Python") ? "Software Engineer (Python / AI)" : "Software Engineer (TypeScript)",
      ])
    ),
    coreSkills: coreSkills.length ? coreSkills : skills.slice(0, 6),
    frameworks,
    tools,
    domains: ["Software Engineering", "Web Applications"],
    preferredLocations: remoteCue === "REMOTE" ? ["Remote"] : ["Remote", "Hybrid"],
    remoteCue,
    salaryCue: "",
    education: [],
    certifications: [],
    projects: [],
    highlights: rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => /^[•\-*]/.test(l) && l.length > 20)
      .slice(0, 5)
      .map((l) => l.replace(/^[•\-*]\s*/, "")),
    atsScore,
    strengths,
    skillGaps,
    searchKeywords: [
      `${primaryTitle} ${skills.slice(0, 3).join(" ")}`.trim(),
      `${skills.slice(0, 2).join(" ")} Remote Engineer`.trim(),
    ].filter(Boolean),
  };
}

export async function analyzeResumeWithGemini(
  rawText: string,
  pdfInline?: { base64: string; mimeType: string },
  allowGemini = true
): Promise<{ analysis: ResumeAnalysis; source: "gemini" | "heuristic" }> {
  const client = allowGemini ? getClient() : null;
  if (!client) {
    return { analysis: analyzeResumeHeuristic(rawText), source: "heuristic" };
  }

  const prompt = `Analyze the following candidate resume deeply and return strictly structured JSON.
Extract contact info, links, years of experience, seniority (Intern/Junior/Mid/Senior/Lead), primary job title, adjacent target job titles, technical skills, frameworks, tools, domains, preferred locations, remote preference cue (REMOTE/HYBRID/ONSITE/ANY), salary cues (if mentioned), education, certifications, projects, 3-5 top impact highlights, an honest ATS score (0-100), strengths, skill gaps, and 3-5 sharp job search keywords.

RESUME TEXT:
${rawText.slice(0, 25000)}`;

  const contents: Array<Record<string, unknown>> = [{ text: prompt }];
  if (pdfInline) {
    contents.push({
      inlineData: {
        data: pdfInline.base64,
        mimeType: pdfInline.mimeType,
      },
    });
  }

  const response = await withRetry(() =>
    client.models.generateContent({
      model: getGeminiModel(),
      contents: [{ role: "user", parts: contents }],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            fullName: { type: Type.STRING },
            email: { type: Type.STRING },
            phone: { type: Type.STRING },
            linkedinUrl: { type: Type.STRING },
            githubUrl: { type: Type.STRING },
            portfolioUrl: { type: Type.STRING },
            location: { type: Type.STRING },
            summary: { type: Type.STRING },
            yearsOfExperience: { type: Type.NUMBER },
            seniority: { type: Type.STRING, enum: ["Intern", "Junior", "Mid", "Senior", "Lead"] },
            primaryTitle: { type: Type.STRING },
            targetTitles: { type: Type.ARRAY, items: { type: Type.STRING } },
            coreSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            frameworks: { type: Type.ARRAY, items: { type: Type.STRING } },
            tools: { type: Type.ARRAY, items: { type: Type.STRING } },
            domains: { type: Type.ARRAY, items: { type: Type.STRING } },
            preferredLocations: { type: Type.ARRAY, items: { type: Type.STRING } },
            remoteCue: { type: Type.STRING, enum: ["REMOTE", "HYBRID", "ONSITE", "ANY"] },
            salaryCue: { type: Type.STRING },
            education: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  degree: { type: Type.STRING },
                  institution: { type: Type.STRING },
                  year: { type: Type.STRING },
                },
              },
            },
            certifications: { type: Type.ARRAY, items: { type: Type.STRING } },
            projects: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  description: { type: Type.STRING },
                  tech: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
              },
            },
            highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
            atsScore: { type: Type.NUMBER },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            skillGaps: { type: Type.ARRAY, items: { type: Type.STRING } },
            searchKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ["primaryTitle", "seniority", "coreSkills", "atsScore", "strengths", "skillGaps"],
        },
      },
    })
  );

  const jsonText = response.text?.trim() ?? "{}";
  const parsed = resumeAnalysisSchema.parse(JSON.parse(jsonText));
  return { analysis: parsed, source: "gemini" };
}

export interface DiscoveredJobRaw {
  title: string;
  company: string;
  location: string;
  workMode: "REMOTE" | "HYBRID" | "ONSITE";
  source: string;
  applyUrl: string;
  descriptionSnippet: string;
  salaryText: string;
  postedText: string;
}

export async function discoverJobsWithGeminiGrounding(params: {
  role: string;
  skills: string[];
  location: string;
  workMode: string;
  experienceLevel: string;
  limit: number;
}): Promise<DiscoveredJobRaw[]> {
  const client = getClient();
  if (!client) return [];

  const prompt = `Search the live web for up to ${params.limit} currently open job postings matching:
- Target Role: ${params.role}
- Core Skills: ${params.skills.slice(0, 8).join(", ")}
- Location: ${params.location || "India / Remote / Global"}
- Work Mode: ${params.workMode}
- Experience Level: ${params.experienceLevel}

Prioritize DIRECT job application URLs from:
- boards.greenhouse.io
- jobs.lever.co
- jobs.ashbyhq.com
- linkedin.com/jobs
- wellfound.com
- naukri.com
- indeed.com
- Official company career pages

Return ONLY a valid JSON array (no markdown fences) where each element has:
title, company, location, workMode ("REMOTE" | "HYBRID" | "ONSITE"), source, applyUrl (must be a real direct HTTP(S) URL found in search results), descriptionSnippet (max 220 chars), salaryText (empty string if not listed), postedText (e.g. "3 days ago" or "Recent").
Never invent URLs.`;

  try {
    const response = await withRetry(() =>
      client.models.generateContent({
        model: getGeminiModel(),
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: {
          tools: [{ googleSearch: {} }],
        },
      })
    );

    const rawText = response.text ?? "";
    const jsonMatch = rawText.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return [];

    const parsed = JSON.parse(jsonMatch[0]) as Array<Record<string, unknown>>;
    const results: DiscoveredJobRaw[] = [];
    for (const item of parsed) {
      const url = normalizeExternalUrl(String(item.applyUrl ?? ""));
      if (!url) continue;
      const modeRaw = String(item.workMode ?? "REMOTE").toUpperCase();
      const workMode: "REMOTE" | "HYBRID" | "ONSITE" =
        modeRaw === "HYBRID" ? "HYBRID" : modeRaw === "ONSITE" ? "ONSITE" : "REMOTE";
      results.push({
        title: String(item.title ?? "").trim() || params.role,
        company: String(item.company ?? "Unknown Company").trim(),
        location: String(item.location ?? params.location ?? "Remote").trim(),
        workMode,
        source: String(item.source ?? "Web Search").trim(),
        applyUrl: url,
        descriptionSnippet: String(item.descriptionSnippet ?? "").slice(0, 280),
        salaryText: String(item.salaryText ?? "").trim(),
        postedText: String(item.postedText ?? "Recent").trim(),
      });
    }
    return results.slice(0, params.limit);
  } catch (err) {
    console.warn("Gemini grounding discovery warning:", err instanceof Error ? err.message : err);
    return [];
  }
}

export interface ScoredJobResult {
  matchScore: number;
  matchReason: string;
  matchedSkills: string[];
  missingSkills: string[];
}

export function scoreJobHeuristic(
  job: DiscoveredJobRaw,
  analysis: ResumeAnalysis
): ScoredJobResult {
  const haystack = `${job.title} ${job.descriptionSnippet} ${job.location} ${job.company}`.toLowerCase();
  const candidateSkills = Array.from(
    new Set([...analysis.coreSkills, ...analysis.frameworks, ...analysis.tools])
  );
  const matched = candidateSkills.filter((skill) => haystack.includes(skill.toLowerCase()));
  const roleTokens = analysis.primaryTitle
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 2 && !["senior", "junior", "lead", "mid"].includes(t));
  const titleHits = roleTokens.filter((t) => job.title.toLowerCase().includes(t)).length;

  const missing: string[] = [];
  for (const tech of ["Kubernetes", "Terraform", "Go", "Rust", "GraphQL", "AWS", "GCP", "Python", "TypeScript"]) {
    if (
      haystack.includes(tech.toLowerCase()) &&
      !candidateSkills.some((s) => s.toLowerCase() === tech.toLowerCase())
    ) {
      missing.push(tech);
    }
  }

  const baseScore = 44;
  const skillBoost = Math.min(34, matched.length * 7);
  const titleBoost = Math.min(18, titleHits * 9);
  const remoteBonus =
    analysis.remoteCue === "REMOTE" && job.workMode === "REMOTE" ? 6 : job.workMode === "REMOTE" ? 3 : 0;

  const matchScore = Math.max(30, Math.min(97, baseScore + skillBoost + titleBoost + remoteBonus));
  const matchReason =
    matched.length > 0
      ? `Matches ${matched.slice(0, 4).join(", ")} with strong ${job.workMode.toLowerCase()} role alignment.`
      : `Related ${job.title} opportunity aligned with ${analysis.primaryTitle}.`;

  return {
    matchScore,
    matchReason,
    matchedSkills: matched.slice(0, 8),
    missingSkills: missing.slice(0, 4),
  };
}

export async function scoreJobsWithGemini(
  jobs: DiscoveredJobRaw[],
  analysis: ResumeAnalysis,
  allowGemini = true
): Promise<{ scores: ScoredJobResult[]; source: "gemini" | "heuristic" }> {
  const client = allowGemini ? getClient() : null;
  if (!client || jobs.length === 0) {
    return {
      scores: jobs.map((j) => scoreJobHeuristic(j, analysis)),
      source: "heuristic",
    };
  }

  const candidateProfileSummary = {
    primaryTitle: analysis.primaryTitle,
    seniority: analysis.seniority,
    yearsOfExperience: analysis.yearsOfExperience,
    skills: [...analysis.coreSkills, ...analysis.frameworks, ...analysis.tools].slice(0, 25),
    preferredLocations: analysis.preferredLocations,
    remoteCue: analysis.remoteCue,
  };

  const compactJobs = jobs.map((j, index) => ({
    index,
    title: j.title,
    company: j.company,
    location: j.location,
    workMode: j.workMode,
    snippet: j.descriptionSnippet.slice(0, 180),
  }));

  try {
    const response = await withRetry(() =>
      client.models.generateContent({
        model: getGeminiModel(),
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `Score each job listing (0-100) for fit against this candidate profile. Give a concise 1-sentence matchReason, matchedSkills, and missingSkills.
Candidate: ${JSON.stringify(candidateProfileSummary)}
Jobs: ${JSON.stringify(compactJobs)}`,
              },
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              scores: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    index: { type: Type.INTEGER },
                    matchScore: { type: Type.NUMBER },
                    matchReason: { type: Type.STRING },
                    matchedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                    missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ["index", "matchScore", "matchReason", "matchedSkills", "missingSkills"],
                },
              },
            },
            required: ["scores"],
          },
        },
      })
    );

    const parsed = jobBatchScoreSchema.parse(JSON.parse(response.text ?? "{}"));
    const byIdx = new Map(parsed.scores.map((s) => [s.index, s]));
    const scores = jobs.map((job, idx) => {
      const s = byIdx.get(idx);
      if (!s) return scoreJobHeuristic(job, analysis);
      return {
        matchScore: Math.round(Math.max(0, Math.min(100, s.matchScore))),
        matchReason: s.matchReason,
        matchedSkills: s.matchedSkills,
        missingSkills: s.missingSkills,
      };
    });
    return { scores, source: "gemini" };
  } catch (err) {
    console.warn("Gemini scoring fallback:", err instanceof Error ? err.message : err);
    return {
      scores: jobs.map((j) => scoreJobHeuristic(j, analysis)),
      source: "heuristic",
    };
  }
}

export async function generateApplicationKitWithGemini(params: {
  jobTitle: string;
  company: string;
  location: string;
  descriptionSnippet: string;
  matchedSkills: string[];
  candidateName: string;
  analysis: ResumeAnalysis;
  allowGemini?: boolean;
}): Promise<{ kit: ApplicationKit; source: "gemini" | "heuristic" }> {
  const client = params.allowGemini === false ? null : getClient();

  const buildFallback = (): ApplicationKit => {
    const name = params.candidateName || params.analysis.fullName || "Candidate";
    const skillsList =
      params.matchedSkills.length > 0
        ? params.matchedSkills.slice(0, 4).join(", ")
        : params.analysis.coreSkills.slice(0, 4).join(", ");
    const highlight =
      params.analysis.highlights[0] ??
      `delivered scalable products using ${skillsList || "modern web technologies"}`;

    return {
      coverLetter: `Dear ${params.company} Hiring Team,\n\nI am excited to apply for the ${params.jobTitle} position (${params.location}). With ${params.analysis.yearsOfExperience || 3}+ years of experience as a ${params.analysis.primaryTitle}, I bring hands-on strengths in ${skillsList || "full-stack engineering"}.\n\nIn my recent work, I ${highlight.charAt(0).toLowerCase() + highlight.slice(1)}. I am energized by ${params.company}'s product direction and would love to contribute right away.\n\nThank you for considering my application.\n\nBest regards,\n${name}`,
      recruiterNote: `Hi! I just applied for the ${params.jobTitle} role at ${params.company}. My background closely matches your needs in ${skillsList || params.analysis.primaryTitle}, and I'd love to share a quick highlight of my recent work.`,
      customAnswers: [
        {
          question: "Why do you want to join " + params.company + "?",
          answer: `I'm drawn to ${params.company}'s focus and the opportunity to contribute directly to the ${params.jobTitle} role using my experience in ${skillsList || "software engineering"}.`,
        },
        {
          question: "Describe a relevant achievement you're proud of.",
          answer: highlight,
        },
        {
          question: "What is your availability / notice period?",
          answer: "Available to discuss start dates flexibly based on the team's onboarding timeline.",
        },
      ],
    };
  };

  if (!client) {
    return { kit: buildFallback(), source: "heuristic" };
  }

  try {
    const response = await withRetry(() =>
      client.models.generateContent({
        model: getGeminiModel(),
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `Write a crisp, human-sounding, tailored job application kit for this candidate and job. Never fabricate metrics or experience not present in the resume summary.
Return JSON with:
- coverLetter (140-210 words, crisp and specific, ready to paste)
- recruiterNote (short LinkedIn/email DM under 280 chars)
- customAnswers (array of 3 common ATS Q&A objects with { question, answer })

JOB:
Title: ${params.jobTitle}
Company: ${params.company}
Location: ${params.location}
Snippet: ${params.descriptionSnippet}
Matched Skills: ${params.matchedSkills.join(", ")}

CANDIDATE:
Name: ${params.candidateName || params.analysis.fullName}
Title: ${params.analysis.primaryTitle} (${params.analysis.yearsOfExperience} yrs)
Skills: ${[...params.analysis.coreSkills, ...params.analysis.frameworks, ...params.analysis.tools].join(", ")}
Highlights: ${params.analysis.highlights.join(" | ")}`,
              },
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              coverLetter: { type: Type.STRING },
              recruiterNote: { type: Type.STRING },
              customAnswers: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    answer: { type: Type.STRING },
                  },
                  required: ["question", "answer"],
                },
              },
            },
            required: ["coverLetter", "recruiterNote", "customAnswers"],
          },
        },
      })
    );

    const parsed = applicationKitSchema.parse(JSON.parse(response.text ?? "{}"));
    return { kit: parsed, source: "gemini" };
  } catch (err) {
    console.warn("Gemini kit fallback:", err instanceof Error ? err.message : err);
    return { kit: buildFallback(), source: "heuristic" };
  }
}

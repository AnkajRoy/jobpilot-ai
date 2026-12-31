import {
  discoverJobsWithGeminiGrounding,
  hasGeminiKey,
  scoreJobsWithGemini,
  type DiscoveredJobRaw,
} from "./gemini";
import { normalizeExternalUrl, type ResumeAnalysis } from "./validators";

async function fetchJsonWithTimeout(url: string, timeoutMs = 8000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "JobPilot-AI/1.0 (+https://github.com/AnkajRoy/jobpilot-ai)",
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function detectSourceFromUrl(url: string, fallback: string): string {
  const lower = url.toLowerCase();
  if (lower.includes("greenhouse.io")) return "Greenhouse";
  if (lower.includes("lever.co")) return "Lever";
  if (lower.includes("ashbyhq.com")) return "Ashby";
  if (lower.includes("linkedin.com")) return "LinkedIn";
  if (lower.includes("wellfound.com")) return "Wellfound";
  if (lower.includes("naukri.com")) return "Naukri";
  if (lower.includes("indeed.")) return "Indeed";
  if (lower.includes("remotive.com")) return "Remotive";
  if (lower.includes("arbeitnow.com")) return "Arbeitnow";
  return fallback;
}

function normalizeDedupKey(company: string, title: string): string {
  const clean = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  return `${clean(company)}::${clean(title)}`;
}

async function fetchRemotiveJobs(role: string, skills: string[]): Promise<DiscoveredJobRaw[]> {
  const searchTerm = encodeURIComponent(role.split(/\s+/).slice(0, 3).join(" "));
  const data = (await fetchJsonWithTimeout(
    `https://remotive.com/api/remote-jobs?search=${searchTerm}&limit=18`
  )) as { jobs?: Array<Record<string, unknown>> } | null;

  if (!data?.jobs || !Array.isArray(data.jobs)) return [];

  const tokens = [
    ...role.toLowerCase().split(/\s+/),
    ...skills.slice(0, 6).map((s) => s.toLowerCase()),
  ].filter((t) => t.length > 2);

  return data.jobs
    .filter((j) => {
      const text = `${j.title ?? ""} ${j.category ?? ""} ${j.description ?? ""}`.toLowerCase();
      return tokens.some((t) => text.includes(t));
    })
    .slice(0, 12)
    .map((j): DiscoveredJobRaw | null => {
      const url = normalizeExternalUrl(String(j.url ?? ""));
      if (!url) return null;
      const pubDate = String(j.publication_date ?? "");
      return {
        title: String(j.title ?? "").trim(),
        company: String(j.company_name ?? "Remote Company").trim(),
        location: String(j.candidate_required_location ?? "Remote").trim() || "Remote",
        workMode: "REMOTE",
        source: detectSourceFromUrl(url, "Remotive"),
        applyUrl: url,
        descriptionSnippet: stripHtml(String(j.description ?? "")).slice(0, 240),
        salaryText: String(j.salary ?? "").trim(),
        postedText: pubDate ? pubDate.slice(0, 10) : "Recent",
      };
    })
    .filter((x): x is DiscoveredJobRaw => x !== null);
}

async function fetchArbeitnowJobs(role: string, skills: string[]): Promise<DiscoveredJobRaw[]> {
  const data = (await fetchJsonWithTimeout(
    "https://www.arbeitnow.com/api/job-board-api"
  )) as { data?: Array<Record<string, unknown>> } | null;

  if (!data?.data || !Array.isArray(data.data)) return [];

  const tokens = [
    ...role.toLowerCase().split(/\s+/).filter((t) => !["senior", "junior", "lead", "mid"].includes(t)),
    ...skills.slice(0, 6).map((s) => s.toLowerCase()),
  ].filter((t) => t.length > 2);

  return data.data
    .filter((j) => {
      const text = `${j.title ?? ""} ${j.description ?? ""}`.toLowerCase();
      return tokens.some((t) => text.includes(t));
    })
    .slice(0, 12)
    .map((j): DiscoveredJobRaw | null => {
      const url = normalizeExternalUrl(String(j.url ?? ""));
      if (!url) return null;
      const isRemote = Boolean(j.remote);
      const createdTs = typeof j.created_at === "number" ? j.created_at * 1000 : null;
      return {
        title: String(j.title ?? "").trim(),
        company: String(j.company_name ?? "Company").trim(),
        location: String(j.location ?? (isRemote ? "Remote" : "Europe")).trim(),
        workMode: isRemote ? "REMOTE" : "ONSITE",
        source: detectSourceFromUrl(url, "Arbeitnow"),
        applyUrl: url,
        descriptionSnippet: stripHtml(String(j.description ?? "")).slice(0, 240),
        salaryText: "",
        postedText: createdTs ? new Date(createdTs).toISOString().slice(0, 10) : "Recent",
      };
    })
    .filter((x): x is DiscoveredJobRaw => x !== null);
}

async function fetchAdzunaJobs(role: string, location: string): Promise<DiscoveredJobRaw[]> {
  const appId = process.env.ADZUNA_APP_ID?.trim();
  const appKey = process.env.ADZUNA_APP_KEY?.trim();
  if (!appId || !appKey) return [];

  const country = /india|bengaluru|bangalore|mumbai|hyderabad|delhi|pune/i.test(location)
    ? "in"
    : /uk|london/i.test(location)
      ? "gb"
      : "us";

  const params = new URLSearchParams({
    app_id: appId,
    app_key: appKey,
    what: role,
    where: location || "",
    results_per_page: "10",
  });

  const data = (await fetchJsonWithTimeout(
    `https://api.adzuna.com/v1/api/jobs/${country}/search/1?${params.toString()}`
  )) as { results?: Array<Record<string, unknown>> } | null;

  if (!data?.results || !Array.isArray(data.results)) return [];

  return data.results
    .map((j): DiscoveredJobRaw | null => {
      const url = normalizeExternalUrl(String(j.redirect_url ?? ""));
      if (!url) return null;
      const comp = (j.company as { display_name?: string } | undefined)?.display_name ?? "Company";
      const loc = (j.location as { display_name?: string } | undefined)?.display_name ?? location;
      const title = String(j.title ?? role);
      const isRemote = /remote/i.test(`${title} ${loc}`);
      return {
        title,
        company: comp,
        location: loc || "Not specified",
        workMode: isRemote ? "REMOTE" : "ONSITE",
        source: "Adzuna",
        applyUrl: url,
        descriptionSnippet: stripHtml(String(j.description ?? "")).slice(0, 240),
        salaryText:
          j.salary_min && j.salary_max
            ? `${Math.round(Number(j.salary_min))} – ${Math.round(Number(j.salary_max))}`
            : "",
        postedText: String(j.created ?? "Recent").slice(0, 10),
      };
    })
    .filter((x): x is DiscoveredJobRaw => x !== null);
}

export function buildDirectBoardLinks(role: string, location: string) {
  const q = encodeURIComponent(role);
  const loc = encodeURIComponent(location || "Remote");
  return [
    {
      label: "LinkedIn Jobs",
      url: `https://www.linkedin.com/jobs/search/?keywords=${q}&location=${loc}`,
    },
    {
      label: "Greenhouse Boards",
      url: `https://www.google.com/search?q=site:boards.greenhouse.io+%22${q}%22`,
    },
    {
      label: "Lever Boards",
      url: `https://www.google.com/search?q=site:jobs.lever.co+%22${q}%22`,
    },
    {
      label: "Ashby Boards",
      url: `https://www.google.com/search?q=site:jobs.ashbyhq.com+%22${q}%22`,
    },
    {
      label: "Wellfound",
      url: `https://wellfound.com/jobs?query=${q}`,
    },
    {
      label: "Naukri",
      url: `https://www.naukri.com/${role.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-jobs`,
    },
    {
      label: "Indeed",
      url: `https://www.indeed.com/jobs?q=${q}&l=${loc}`,
    },
  ];
}

export async function runJobDiscovery(params: {
  analysis: ResumeAnalysis;
  roleOverride?: string;
  location?: string;
  workMode: "ANY" | "REMOTE" | "HYBRID" | "ONSITE";
  experienceLevel: "ANY" | "Intern" | "Junior" | "Mid" | "Senior" | "Lead";
  minMatchScore: number;
  includePublicApis: boolean;
  includeGeminiSearch: boolean;
  allowGemini?: boolean;
  maxJobs: number;
}) {
  const allowGemini = params.allowGemini !== false;
  const role = params.roleOverride?.trim() || params.analysis.primaryTitle || "Software Engineer";
  const skills = Array.from(
    new Set([
      ...params.analysis.coreSkills,
      ...params.analysis.frameworks,
      ...params.analysis.tools,
    ])
  );
  const location =
    params.location?.trim() ||
    params.analysis.preferredLocations[0] ||
    params.analysis.location ||
    "Remote";

  const tasks: Array<Promise<{ label: string; jobs: DiscoveredJobRaw[] }>> = [];

  if (allowGemini && params.includeGeminiSearch && hasGeminiKey()) {
    tasks.push(
      discoverJobsWithGeminiGrounding({
        role,
        skills,
        location,
        workMode: params.workMode,
        experienceLevel:
          params.experienceLevel === "ANY" ? params.analysis.seniority : params.experienceLevel,
        limit: Math.min(18, params.maxJobs),
      }).then((jobs) => ({ label: "Gemini Live Search", jobs }))
    );
  }

  if (params.includePublicApis) {
    tasks.push(
      fetchRemotiveJobs(role, skills).then((jobs) => ({ label: "Remotive API", jobs }))
    );
    tasks.push(
      fetchArbeitnowJobs(role, skills).then((jobs) => ({ label: "Arbeitnow API", jobs }))
    );
    if (process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY) {
      tasks.push(
        fetchAdzunaJobs(role, location).then((jobs) => ({ label: "Adzuna API", jobs }))
      );
    }
  }

  const settled = await Promise.all(tasks);
  const sourcesUsed: string[] = [];
  const rawList: DiscoveredJobRaw[] = [];

  for (const res of settled) {
    if (res.jobs.length > 0) {
      sourcesUsed.push(`${res.label} (${res.jobs.length})`);
      rawList.push(...res.jobs);
    }
  }

  // Deduplicate by URL and (company, title)
  const seenUrls = new Set<string>();
  const seenKeys = new Set<string>();
  const deduped: DiscoveredJobRaw[] = [];

  for (const job of rawList) {
    const cleanUrl = normalizeExternalUrl(job.applyUrl);
    if (!cleanUrl) continue;
    const key = normalizeDedupKey(job.company, job.title);
    if (seenUrls.has(cleanUrl) || seenKeys.has(key)) continue;

    // Respect explicit work mode filter if selected
    if (params.workMode !== "ANY" && job.workMode !== params.workMode) {
      continue;
    }

    seenUrls.add(cleanUrl);
    seenKeys.add(key);
    deduped.push({ ...job, applyUrl: cleanUrl });
  }

  const capped = deduped.slice(0, params.maxJobs);
  const { scores, source: scoringSource } = await scoreJobsWithGemini(
    capped,
    params.analysis,
    allowGemini
  );

  const scored = capped
    .map((job, idx) => ({
      ...job,
      ...scores[idx],
    }))
    .filter((j) => j.matchScore >= params.minMatchScore)
    .sort((a, b) => b.matchScore - a.matchScore);

  return {
    querySummary: `${role} • ${location} • ${params.workMode}`,
    sourcesUsed,
    scoringSource,
    totalRaw: rawList.length,
    jobs: scored,
    directBoardLinks: buildDirectBoardLinks(role, location),
  };
}

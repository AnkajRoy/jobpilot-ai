import type { ResumeAnalysis } from "./validators";

export const DEMO_SAMPLE_RESUME_TEXT = `AARAV SHARMA
Bengaluru, India | +91 98765 43210 | aarav.sharma@example.dev
LinkedIn: https://linkedin.com/in/aarav-sharma-dev | GitHub: https://github.com/aarav-sharma-dev | Portfolio: https://aaravsharma.dev

SUMMARY
Full-Stack Software Engineer with 4.5 years of experience building scalable TypeScript, Next.js, Node.js, and PostgreSQL web applications and AI-powered workflows. Delivered multi-tenant SaaS products serving 120K+ monthly active users with 99.95% uptime.

SKILLS
Languages: TypeScript, JavaScript, Python, SQL
Frontend: React, Next.js (App Router), Tailwind CSS, Redux, Playwright
Backend: Node.js, Express, NestJS, FastAPI, GraphQL, REST APIs
Data & Cloud: PostgreSQL, Prisma, Redis, Docker, Google Cloud Run, AWS, CI/CD (GitHub Actions)
AI/ML: Google Gemini API, LangChain, RAG pipelines, Vector Databases, Prompt Engineering

EXPERIENCE
Senior Full-Stack Engineer — NovaStack Labs (2023 – Present, Bengaluru / Hybrid)
• Led migration of core analytics platform to Next.js App Router + PostgreSQL, cutting P95 load latency by 48%.
• Built an AI document triage assistant using Gemini structured outputs, reducing manual review time by 62%.
• Designed role-based multi-tenant auth, Stripe billing webhooks, and automated Playwright E2E regression suites.

Software Engineer — CloudPulse Technologies (2021 – 2023, Remote)
• Engineered high-throughput webhook ingestion pipelines in Node.js + Redis processing 1.8M events/day.
• Built responsive React dashboards and reusable design-system components used across 6 product teams.

EDUCATION
B.Tech in Computer Science & Engineering — National Institute of Technology, Surathkal (2021)

CERTIFICATIONS
Google Cloud Associate Cloud Engineer (2024)

PROJECTS
• OpenBoard AI: Open-source collaborative kanban board with AI task breakdown (1.2K GitHub stars).
• QueryLens: Natural language to SQL explorer built with FastAPI, PostgreSQL, and Gemini.
`;

export const DEMO_SAMPLE_ANALYSIS: ResumeAnalysis = {
  fullName: "Aarav Sharma",
  email: "aarav.sharma@example.dev",
  phone: "+91 98765 43210",
  linkedinUrl: "https://linkedin.com/in/aarav-sharma-dev",
  githubUrl: "https://github.com/aarav-sharma-dev",
  portfolioUrl: "https://aaravsharma.dev",
  location: "Bengaluru, India",
  summary:
    "Full-Stack Software Engineer with 4.5 years building scalable TypeScript, Next.js, Node.js, PostgreSQL, and Gemini AI SaaS applications.",
  yearsOfExperience: 4.5,
  seniority: "Senior",
  primaryTitle: "Senior Full-Stack Engineer",
  targetTitles: [
    "Senior Full-Stack Engineer",
    "Staff Frontend Engineer",
    "Full-Stack AI Engineer",
    "Software Engineer (TypeScript/Node.js)",
  ],
  coreSkills: ["TypeScript", "JavaScript", "Python", "SQL", "System Design", "REST APIs", "GraphQL"],
  frameworks: ["React", "Next.js", "Tailwind CSS", "Node.js", "Express", "NestJS", "FastAPI", "Prisma"],
  tools: ["PostgreSQL", "Redis", "Docker", "Google Cloud Run", "AWS", "GitHub Actions", "Playwright"],
  domains: ["SaaS", "Developer Tools", "Applied AI", "Analytics"],
  preferredLocations: ["Bengaluru", "Remote - India", "Remote - Global"],
  remoteCue: "HYBRID",
  salaryCue: "₹28L – ₹45L / $90K – $140K",
  education: [
    {
      degree: "B.Tech in Computer Science & Engineering",
      institution: "NIT Surathkal",
      year: "2021",
    },
  ],
  certifications: ["Google Cloud Associate Cloud Engineer (2024)"],
  projects: [
    {
      name: "OpenBoard AI",
      description: "Open-source collaborative kanban board with AI task breakdown (1.2K GitHub stars).",
      tech: ["Next.js", "TypeScript", "Gemini API"],
    },
    {
      name: "QueryLens",
      description: "Natural language to SQL explorer built with FastAPI, PostgreSQL, and Gemini.",
      tech: ["FastAPI", "PostgreSQL", "Python"],
    },
  ],
  highlights: [
    "Cut P95 load latency by 48% migrating analytics platform to Next.js App Router + PostgreSQL",
    "Built AI document triage assistant with Gemini, reducing manual review time by 62%",
    "Engineered Node.js + Redis ingestion pipeline processing 1.8M events/day",
  ],
  atsScore: 86,
  strengths: [
    "Quantified engineering impact in every role (48% latency drop, 62% time saved, 1.8M events/day)",
    "Strong modern TypeScript/Next.js + PostgreSQL + AI stack alignment",
    "Relevant cloud certification and open-source traction (1.2K stars)",
  ],
  skillGaps: [
    "Kubernetes / Terraform infrastructure-as-code exposure not explicitly listed",
    "Add explicit evaluation metrics (accuracy/hallucination rate) for AI/RAG workflows",
  ],
  searchKeywords: [
    "Senior Full-Stack Engineer TypeScript Next.js",
    "Full-Stack AI Engineer Gemini Node.js",
    "React PostgreSQL Software Engineer Remote",
  ],
};

export interface DemoJobTemplate {
  title: string;
  company: string;
  location: string;
  workMode: "REMOTE" | "HYBRID" | "ONSITE";
  source: string;
  applyUrl: string;
  descriptionSnippet: string;
  matchScore: number;
  matchReason: string;
  matchedSkills: string[];
  missingSkills: string[];
  salaryText: string;
  postedText: string;
  approved: boolean;
}

export const DEMO_JOBS: DemoJobTemplate[] = [
  {
    title: "Senior Full-Stack Engineer (Next.js + AI)",
    company: "Vercel (Demo Listing)",
    location: "Remote - Global",
    workMode: "REMOTE",
    source: "Greenhouse",
    applyUrl: "https://boards.greenhouse.io/vercel",
    descriptionSnippet:
      "Build developer-first web experiences and AI workflows using Next.js App Router, TypeScript, and edge-native APIs.",
    matchScore: 93,
    matchReason: "Direct match on Next.js App Router, TypeScript, performance tuning, and applied AI features.",
    matchedSkills: ["Next.js", "TypeScript", "React", "Node.js", "AI/ML"],
    missingSkills: ["Turborepo internals"],
    salaryText: "$140K – $185K",
    postedText: "2 days ago",
    approved: true,
  },
  {
    title: "Full-Stack Product Engineer",
    company: "Linear (Demo Listing)",
    location: "Remote - Europe / APAC",
    workMode: "REMOTE",
    source: "Ashby",
    applyUrl: "https://jobs.ashbyhq.com/linear",
    descriptionSnippet:
      "Own fast, polished product workflows from React frontend to PostgreSQL schema and sync engine.",
    matchScore: 88,
    matchReason: "Strong frontend polish + PostgreSQL architecture + SaaS product ownership.",
    matchedSkills: ["React", "TypeScript", "PostgreSQL", "System Design"],
    missingSkills: ["Local-first sync engines"],
    salaryText: "$130K – $170K",
    postedText: "3 days ago",
    approved: true,
  },
  {
    title: "Senior Software Engineer — Platform",
    company: "Razorpay (Demo Listing)",
    location: "Bengaluru, India",
    workMode: "HYBRID",
    source: "Lever",
    applyUrl: "https://jobs.lever.co/razorpay",
    descriptionSnippet:
      "Scale high-throughput merchant dashboards and event pipelines using Node.js, TypeScript, Redis, and PostgreSQL.",
    matchScore: 85,
    matchReason: "Bengaluru hybrid fit with proven 1.8M events/day Node.js + Redis experience.",
    matchedSkills: ["Node.js", "Redis", "PostgreSQL", "TypeScript", "Docker"],
    missingSkills: ["Go microservices"],
    salaryText: "₹32L – ₹48L",
    postedText: "1 day ago",
    approved: true,
  },
  {
    title: "Applied AI Full-Stack Engineer",
    company: "Postman (Demo Listing)",
    location: "Bengaluru / Remote India",
    workMode: "HYBRID",
    source: "LinkedIn",
    applyUrl: "https://www.linkedin.com/jobs/search/?keywords=Applied%20AI%20Engineer%20Postman",
    descriptionSnippet:
      "Build agentic developer experiences integrating LLM structured outputs, REST/GraphQL tooling, and React UIs.",
    matchScore: 82,
    matchReason: "Strong alignment on LLM structured outputs, developer tools, REST/GraphQL, and React.",
    matchedSkills: ["React", "REST APIs", "GraphQL", "Gemini API", "Python"],
    missingSkills: ["LLM eval harnesses"],
    salaryText: "₹30L – ₹46L",
    postedText: "4 days ago",
    approved: false,
  },
  {
    title: "Frontend Platform Engineer (TypeScript)",
    company: "Stripe (Demo Listing)",
    location: "Bengaluru, India",
    workMode: "HYBRID",
    source: "Company Site",
    applyUrl: "https://stripe.com/jobs/search",
    descriptionSnippet:
      "Deliver resilient, accessible UI infrastructure, design-system components, and Playwright test suites.",
    matchScore: 79,
    matchReason: "Direct match on reusable design systems, React, TypeScript, and Playwright automation.",
    matchedSkills: ["React", "TypeScript", "Playwright", "Tailwind CSS"],
    missingSkills: ["Ruby on Rails"],
    salaryText: "₹36L – ₹54L",
    postedText: "5 days ago",
    approved: false,
  },
  {
    title: "Full-Stack Engineer (FastAPI + Next.js)",
    company: "Wellfound AI Startup (Demo Listing)",
    location: "Remote - Global",
    workMode: "REMOTE",
    source: "Wellfound",
    applyUrl: "https://wellfound.com/jobs",
    descriptionSnippet:
      "Join an early-stage applied AI team shipping customer-facing copilots with FastAPI, PostgreSQL, and Next.js.",
    matchScore: 76,
    matchReason: "Exact FastAPI + PostgreSQL + Next.js stack match from QueryLens & NovaStack work.",
    matchedSkills: ["FastAPI", "Next.js", "PostgreSQL", "Python"],
    missingSkills: ["Terraform"],
    salaryText: "$100K – $135K + Equity",
    postedText: "6 days ago",
    approved: false,
  },
];

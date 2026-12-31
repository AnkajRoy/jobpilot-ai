export const BRAND = {
  productName: "JobPilot AI",
  companyName: "ScriptWise",
  handle: "@stackbyankaj",
  endorsement: "by ScriptWise (@stackbyankaj)",
  tagline: "Upload once. Match everywhere. Apply one by one.",
  links: {
    youtube: "https://www.youtube.com/@stackbyankaj",
    instagram: "https://www.instagram.com/stackbyankaj",
    github: "https://github.com/AnkajRoy",
    repo: "https://github.com/AnkajRoy/jobpilot-ai",
  },
  get supportEmail(): string {
    return process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || "support@scriptwise.dev";
  },
} as const;

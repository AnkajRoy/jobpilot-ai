import { NextRequest, NextResponse } from "next/server";
import { approvalBlockedResponse, checkApiAuthWithReason } from "@/lib/auth";
import { db } from "@/lib/db";
import { analyzeResumeHeuristic, analyzeResumeWithGemini, hasGeminiKey } from "@/lib/gemini";
import { logUserEventAsync } from "@/lib/drive-logger";
import { MAX_RESUME_BYTES, parseResumeBuffer } from "@/lib/resume-parser";
import { safeJsonParse } from "@/lib/utils";
import {
  assertAndIncrementUsage,
  PlanLimitError,
  planLimitResponse,
} from "@/lib/entitlements";

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await checkApiAuthWithReason(req);
  if (errorResponse) return errorResponse;
  const blocked = approvalBlockedResponse(user);
  if (blocked) return blocked;

  try {
    if (user.isGuest) {
      const contentType = req.headers.get("content-type") ?? "";
      let sampleText = "";
      let fileName = "Demo_Resume.txt";
      if (contentType.includes("multipart/form-data")) {
        const fd = await req.formData();
        const file = fd.get("file");
        if (file instanceof File) {
          const buf = Buffer.from(await file.arrayBuffer());
          const parsedFile = await parseResumeBuffer(buf, file.name, file.type);
          sampleText = parsedFile.rawText;
          fileName = file.name.slice(0, 140);
        }
      } else {
        const body = (await req.json()) as { rawText?: string; fileName?: string };
        sampleText = String(body.rawText ?? "").trim();
        fileName = String(body.fileName ?? "Demo_Resume.txt").slice(0, 140);
      }
      const analysis = analyzeResumeHeuristic(sampleText || "Full-Stack Engineer TypeScript React Next.js Node.js");
      return NextResponse.json({
        resume: { id: "demo-preview", fileName, atsScore: analysis.atsScore, createdAt: new Date().toISOString(), analysis },
        profile: {
          fullName: analysis.fullName || user.name,
          email: analysis.email || user.email,
          phone: analysis.phone || "",
          linkedinUrl: analysis.linkedinUrl || "",
          githubUrl: analysis.githubUrl || "",
          portfolioUrl: analysis.portfolioUrl || "",
          currentLocation: analysis.location || "",
          preferredLocations: analysis.preferredLocations,
          remotePreference: analysis.remoteCue,
          expectedSalary: analysis.salaryCue || "",
          noticePeriod: "30 days",
          targetRoles: analysis.targetTitles,
        },
        analysisSource: "heuristic",
        geminiConfigured: false,
      });
    }

    await assertAndIncrementUsage(user.id, "resumesAnalyzed");
    const contentType = req.headers.get("content-type") ?? "";
    let fileName = "Pasted_Resume.txt";
    let mimeType = "text/plain";
    let fileSize = 0;
    let rawText = "";
    let pdfInline: { base64: string; mimeType: string } | undefined;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "Please select a resume file to upload." }, { status: 400 });
      }
      if (file.size > MAX_RESUME_BYTES) {
        return NextResponse.json({ error: "File exceeds the 5 MB size limit." }, { status: 413 });
      }

      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const parsedFile = await parseResumeBuffer(buffer, file.name, file.type);

      if (parsedFile.needsMultimodalFallback && !hasGeminiKey()) {
        return NextResponse.json(
          {
            error:
              "This PDF looks scanned or image-based. Add GEMINI_API_KEY for multimodal OCR, or paste your resume text.",
          },
          { status: 422 }
        );
      }

      fileName = file.name.slice(0, 140);
      mimeType = parsedFile.mimeType;
      fileSize = file.size;
      rawText = parsedFile.rawText;
      pdfInline = parsedFile.pdfInline;
    } else {
      const body = (await req.json()) as { rawText?: string; fileName?: string };
      rawText = String(body.rawText ?? "").trim();
      if (rawText.length < 40) {
        return NextResponse.json(
          { error: "Please paste at least 40 characters of resume content." },
          { status: 400 }
        );
      }
      fileName = String(body.fileName ?? "Pasted_Resume.txt").slice(0, 140);
      fileSize = Buffer.byteLength(rawText, "utf8");
    }

    const { analysis, source } = await analyzeResumeWithGemini(
      rawText,
      pdfInline,
      !user.isGuest
    );

    // Deactivate prior resumes and save the newly analyzed resume
    await db.resume.updateMany({
      where: { userId: user.id, isActive: true },
      data: { isActive: false },
    });

    const resume = await db.resume.create({
      data: {
        userId: user.id,
        fileName,
        mimeType,
        fileSize,
        rawText: rawText || `[Multimodal PDF: ${fileName}]`,
        parsedJson: JSON.stringify(analysis),
        atsScore: Math.round(analysis.atsScore),
        isActive: true,
      },
    });

    // Auto-fill CandidateProfile fields only where currently empty
    const existingProfile = await db.candidateProfile.findUnique({
      where: { userId: user.id },
    });
    const existingPreferred = safeJsonParse<string[]>(existingProfile?.preferredLocations, []);
    const existingTargetRoles = safeJsonParse<string[]>(existingProfile?.targetRoles, []);

    const profileData = {
      fullName: existingProfile?.fullName || analysis.fullName || user.name,
      email: existingProfile?.email || analysis.email || user.email,
      phone: existingProfile?.phone || analysis.phone || "",
      linkedinUrl: existingProfile?.linkedinUrl || analysis.linkedinUrl || "",
      githubUrl: existingProfile?.githubUrl || analysis.githubUrl || "",
      portfolioUrl: existingProfile?.portfolioUrl || analysis.portfolioUrl || "",
      currentLocation: existingProfile?.currentLocation || analysis.location || "",
      preferredLocations: JSON.stringify(
        existingPreferred.length > 0 ? existingPreferred : analysis.preferredLocations
      ),
      remotePreference:
        existingProfile?.remotePreference && existingProfile.remotePreference !== "ANY"
          ? existingProfile.remotePreference
          : analysis.remoteCue,
      expectedSalary: existingProfile?.expectedSalary || analysis.salaryCue || "",
      targetRoles: JSON.stringify(
        existingTargetRoles.length > 0 ? existingTargetRoles : analysis.targetTitles
      ),
    };

    const profile = await db.candidateProfile.upsert({
      where: { userId: user.id },
      update: profileData,
      create: { userId: user.id, ...profileData },
    });

    logUserEventAsync({
      userId: user.id,
      event: "RESUME_ANALYZED",
      email: user.email,
      phone: user.phone,
      details: `${fileName} (ATS ${Math.round(analysis.atsScore)}%, source: ${source})`,
    });

    return NextResponse.json(
      {
        resume: {
          id: resume.id,
          fileName: resume.fileName,
          atsScore: resume.atsScore,
          createdAt: resume.createdAt,
          analysis,
        },
        profile: {
          ...profile,
          preferredLocations: safeJsonParse<string[]>(profile.preferredLocations, []),
          targetRoles: safeJsonParse<string[]>(profile.targetRoles, []),
        },
        analysisSource: source,
        geminiConfigured: hasGeminiKey(),
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof PlanLimitError) {
      logUserEventAsync({
        userId: user.id,
        event: "LIMIT_HIT",
        email: user.email,
        phone: user.phone,
        details: `Hit ${err.feature} limit (${err.used}/${err.limit})`,
      });
      return planLimitResponse(err);
    }
    console.error("Resume upload error:", err);
    const message = err instanceof Error ? err.message : "Failed to analyze resume.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

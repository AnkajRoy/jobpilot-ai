import { NextRequest, NextResponse } from "next/server";
import { getApiAuthUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { safeJsonParse } from "@/lib/utils";
import { candidateProfileUpdateSchema } from "@/lib/validators";

export async function PATCH(req: NextRequest) {
  const user = await getApiAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = candidateProfileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid profile data." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const updateData: Record<string, unknown> = {};
    if (d.fullName !== undefined) updateData.fullName = d.fullName;
    if (d.phone !== undefined) updateData.phone = d.phone;
    if (d.email !== undefined) updateData.email = d.email;
    if (d.linkedinUrl !== undefined) updateData.linkedinUrl = d.linkedinUrl;
    if (d.githubUrl !== undefined) updateData.githubUrl = d.githubUrl;
    if (d.portfolioUrl !== undefined) updateData.portfolioUrl = d.portfolioUrl;
    if (d.currentLocation !== undefined) updateData.currentLocation = d.currentLocation;
    if (d.remotePreference !== undefined) updateData.remotePreference = d.remotePreference;
    if (d.expectedSalary !== undefined) updateData.expectedSalary = d.expectedSalary;
    if (d.noticePeriod !== undefined) updateData.noticePeriod = d.noticePeriod;
    if (d.preferredLocations !== undefined) {
      updateData.preferredLocations = JSON.stringify(d.preferredLocations);
    }
    if (d.targetRoles !== undefined) {
      updateData.targetRoles = JSON.stringify(d.targetRoles);
    }

    const profile = await db.candidateProfile.upsert({
      where: { userId: user.id },
      update: updateData,
      create: {
        userId: user.id,
        fullName: d.fullName ?? user.name,
        email: d.email ?? user.email,
        phone: d.phone ?? "",
        linkedinUrl: d.linkedinUrl ?? "",
        githubUrl: d.githubUrl ?? "",
        portfolioUrl: d.portfolioUrl ?? "",
        currentLocation: d.currentLocation ?? "",
        remotePreference: d.remotePreference ?? "ANY",
        expectedSalary: d.expectedSalary ?? "",
        noticePeriod: d.noticePeriod ?? "",
        preferredLocations: JSON.stringify(d.preferredLocations ?? []),
        targetRoles: JSON.stringify(d.targetRoles ?? []),
      },
    });

    return NextResponse.json({
      profile: {
        ...profile,
        preferredLocations: safeJsonParse<string[]>(profile.preferredLocations, []),
        targetRoles: safeJsonParse<string[]>(profile.targetRoles, []),
      },
    });
  } catch (err) {
    console.error("Profile update error:", err);
    return NextResponse.json({ error: "Could not save profile." }, { status: 500 });
  }
}

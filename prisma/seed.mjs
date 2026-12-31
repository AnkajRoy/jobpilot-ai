import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

async function seed() {
  const demoEmail = "demo@jobpilot.ai";
  const found = await db.user.findUnique({ where: { email: demoEmail } });
  if (!found) {
    const hash = await bcrypt.hash("DemoPilot123!", 10);
    await db.user.create({
      data: {
        email: demoEmail,
        name: "Demo Candidate",
        passwordHash: hash,
        isGuest: false,
        role: "USER",
        planTier: "FREE",
        profile: {
          create: {
            fullName: "Demo Candidate",
            email: demoEmail,
            currentLocation: "Bengaluru, India",
            preferredLocations: JSON.stringify(["Bengaluru", "Remote"]),
            remotePreference: "HYBRID",
            targetRoles: JSON.stringify(["Senior Full-Stack Engineer"]),
          },
        },
      },
    });
    console.log("Created demo account: demo@jobpilot.ai / DemoPilot123!");
  }

  // Optional admin account if ADMIN_EMAIL is configured
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (adminEmail) {
    const admin = await db.user.findUnique({ where: { email: adminEmail } });
    if (admin && admin.role !== "ADMIN") {
      await db.user.update({ where: { id: admin.id }, data: { role: "ADMIN" } });
      console.log("Promoted configured ADMIN_EMAIL to ADMIN:", adminEmail);
    }
  }

  // Seed starter promo codes for @stackbyankaj audience
  const coupons = [
    { code: "SCRIPTWISE20", discountPercent: 20, maxUses: 1000 },
    { code: "FIRST50", discountPercent: 50, maxUses: 100 },
  ];
  for (const c of coupons) {
    await db.couponCode.upsert({
      where: { code: c.code },
      update: {},
      create: {
        code: c.code,
        discountPercent: c.discountPercent,
        maxUses: c.maxUses,
        isActive: true,
      },
    });
  }
  console.log("Seeded promo codes: SCRIPTWISE20 (20% off), FIRST50 (50% off)");
}

seed()
  .catch((error) => {
    console.error("Failed to seed database:", error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());

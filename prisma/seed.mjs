import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

async function seed() {
  const demoEmail = "demo@jobpilot.ai";
  const found = await db.user.findUnique({ where: { email: demoEmail } });
  if (found) {
    console.log("Demo account already seeded.");
    return;
  }

  const hash = await bcrypt.hash("DemoPilot123!", 10);
  await db.user.create({
    data: {
      email: demoEmail,
      name: "Demo Candidate",
      passwordHash: hash,
      isGuest: false,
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

seed()
  .catch((error) => {
    console.error("Failed to seed database:", error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());

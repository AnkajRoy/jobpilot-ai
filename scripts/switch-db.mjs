import fs from "fs";
import path from "path";

const target = process.argv[2];
if (target !== "sqlite" && target !== "postgres") {
  console.error("Usage: node scripts/switch-db.mjs <sqlite|postgres>");
  process.exit(1);
}

const schemaPath = path.join(process.cwd(), "prisma", "schema.prisma");
let content = fs.readFileSync(schemaPath, "utf8");

if (target === "postgres") {
  content = content.replace(/provider\s*=\s*"sqlite"/, 'provider = "postgresql"');
} else {
  content = content.replace(/provider\s*=\s*"postgresql"/, 'provider = "sqlite"');
}

fs.writeFileSync(schemaPath, content, "utf8");
console.log(`Updated prisma/schema.prisma datasource provider to "${target === "postgres" ? "postgresql" : "sqlite"}".`);

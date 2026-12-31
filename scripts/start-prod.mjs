import fs from "fs";
import path from "path";
import { spawn } from "child_process";

const dbUrl = process.env.DATABASE_URL || "file:/tmp/jobpilot.db";
if (dbUrl.startsWith("file:/tmp/")) {
  const targetPath = dbUrl.replace(/^file:/, "");
  const templatePath = path.join(process.cwd(), "prisma", "template.db");
  if (!fs.existsSync(targetPath) && fs.existsSync(templatePath)) {
    fs.copyFileSync(templatePath, targetPath);
    console.log("Initialized SQLite database at", targetPath);
  }
}

process.env.DATABASE_URL = dbUrl;
process.env.HOSTNAME = process.env.HOSTNAME || "0.0.0.0";
process.env.PORT = process.env.PORT || "8080";

const child = spawn(process.execPath, ["server.js"], {
  stdio: "inherit",
  env: process.env,
});

child.on("exit", (code) => process.exit(code ?? 0));
process.on("SIGTERM", () => child.kill("SIGTERM"));
process.on("SIGINT", () => child.kill("SIGINT"));

import fs from "fs";
import path from "path";
import sharp from "sharp";

const publicDir = path.join(process.cwd(), "public");
const logoSvgPath = path.join(publicDir, "logo.svg");
const logoSvg = fs.readFileSync(logoSvgPath);

async function buildIco(png32Buffer) {
  // Minimal valid single-image ICO wrapping a 32x32 PNG
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // ICO type
  header.writeUInt16LE(1, 4); // 1 image

  const dir = Buffer.alloc(16);
  dir.writeUInt8(32, 0); // width
  dir.writeUInt8(32, 1); // height
  dir.writeUInt8(0, 2); // colors
  dir.writeUInt8(0, 3); // reserved
  dir.writeUInt16LE(1, 4); // planes
  dir.writeUInt16LE(32, 6); // bpp
  dir.writeUInt32LE(png32Buffer.length, 8); // size
  dir.writeUInt32LE(6 + 16, 12); // offset

  return Buffer.concat([header, dir, png32Buffer]);
}

async function main() {
  await sharp(logoSvg).resize(192, 192).png().toFile(path.join(publicDir, "icon-192.png"));
  await sharp(logoSvg).resize(512, 512).png().toFile(path.join(publicDir, "icon-512.png"));
  const png32 = await sharp(logoSvg).resize(32, 32).png().toBuffer();
  const ico = await buildIco(png32);
  fs.writeFileSync(path.join(publicDir, "favicon.ico"), ico);

  // Copy logo.svg to app/icon.svg and public/icons/icon.svg for universal consistency
  fs.mkdirSync(path.join(publicDir, "icons"), { recursive: true });
  fs.copyFileSync(logoSvgPath, path.join(publicDir, "icons", "icon.svg"));
  fs.copyFileSync(logoSvgPath, path.join(process.cwd(), "src", "app", "icon.svg"));

  // Generate 1200x630 OpenGraph preview card
  const ogSvg = Buffer.from(`
  <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <defs>
      <radialGradient id="ogBg" cx="20%" cy="20%" r="85%">
        <stop offset="0%" stop-color="#0F172A"/>
        <stop offset="100%" stop-color="#070D19"/>
      </radialGradient>
      <radialGradient id="glow1" cx="15%" cy="15%" r="45%">
        <stop offset="0%" stop-color="#06B6D4" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="#06B6D4" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="glow2" cx="85%" cy="85%" r="45%">
        <stop offset="0%" stop-color="#22C55E" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="#22C55E" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#06B6D4"/>
        <stop offset="100%" stop-color="#22C55E"/>
      </linearGradient>
    </defs>
    <rect width="1200" height="630" fill="url(#ogBg)"/>
    <rect width="1200" height="630" fill="url(#glow1)"/>
    <rect width="1200" height="630" fill="url(#glow2)"/>
    <rect x="48" y="48" width="1104" height="534" rx="32" fill="none" stroke="#1E293B" stroke-width="2"/>
    <text x="310" y="220" font-family="Inter, Arial, sans-serif" font-size="24" font-weight="700" fill="#38BDF8" letter-spacing="2">A SCRIPTWISE (@STACKBYANKAJ) PRODUCT</text>
    <text x="310" y="310" font-family="Inter, Arial, sans-serif" font-size="78" font-weight="800" fill="#FFFFFF">JobPilot AI</text>
    <text x="310" y="382" font-family="Inter, Arial, sans-serif" font-size="34" font-weight="600" fill="url(#accent)">Upload once. Match everywhere. Apply one by one.</text>
    <text x="310" y="446" font-family="Inter, Arial, sans-serif" font-size="24" font-weight="400" fill="#94A3B8">Gemini Resume Analysis • Live Job Discovery • Sequential Guided Apply</text>
    <rect x="310" y="488" width="320" height="50" rx="25" fill="#FACC15" fill-opacity="0.14" stroke="#FACC15" stroke-opacity="0.5" stroke-width="1.5"/>
    <text x="470" y="521" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="21" font-weight="700" fill="#FACC15">Built for Serious Job Hunters</text>
  </svg>`);

  const logoOverlay = await sharp(logoSvg).resize(180, 180).png().toBuffer();
  await sharp(ogSvg)
    .composite([{ input: logoOverlay, left: 96, top: 225 }])
    .png()
    .toFile(path.join(publicDir, "og-image.png"));

  console.log("Generated icon-192.png, icon-512.png, favicon.ico, og-image.png, icons/icon.svg, src/app/icon.svg");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

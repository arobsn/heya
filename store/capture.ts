/**
 * Renders the Chrome Web Store listing images into store/images/.
 * Run with `pnpm store:images`.
 */
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { createServer } from "vite";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const SHOTS = [
  { name: "1-hero", shot: "hero" },
  { name: "2-mentions", shot: "mentions" },
  { name: "3-completions", shot: "completions" },
  { name: "4-popup", shot: "popup" },
  { name: "5-privacy", shot: "privacy" },
  { name: "promo-small-440x280", shot: "tile" },
  { name: "promo-marquee-1400x560", shot: "marquee" },
];

const server = await createServer({
  configFile: here("../vite.config.ts"),
  // The project root, so the popup's logo glob and public/ resolve as in the extension.
  root: here(".."),
  server: { port: 0 },
  optimizeDeps: { entries: ["store/index.html"] },
  logLevel: "warn",
});
await server.listen();
const url = server.resolvedUrls!.local[0] + "store/";

const browser = await chromium.launch();
// Scale 1: the store wants exactly 1280×800, not a 2× retina capture.
const page = await browser.newPage({
  viewport: { width: 1400, height: 800 },
  deviceScaleFactor: 1,
  colorScheme: "light",
  reducedMotion: "reduce",
});

await mkdir(here("images"), { recursive: true });
for (const { name, shot } of SHOTS) {
  await page.goto(`${url}?shot=${shot}`);
  await page.waitForSelector("[data-shot]");
  // The popup renders only once its stubbed storage has loaded.
  if (["popup", "privacy"].includes(shot)) await page.waitForSelector(".popup main");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  // JPEG: the store wants no alpha channel.
  await page.locator("[data-shot]").screenshot({
    path: here(`images/${name}.jpg`),
    type: "jpeg",
    quality: 95,
  });
  console.log(`store/images/${name}.jpg`);
}

await browser.close();
await server.close();

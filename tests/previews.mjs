import { build } from "esbuild";
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
mkdirSync("public/places", { recursive: true });
const { outputFiles } = await build({
  entryPoints: ["tests/showcase.ts"],
  bundle: true,
  write: false,
  format: "iife",
});
const browser = await chromium.launch({
  args:
    process.platform === "darwin"
      ? ["--enable-gpu", "--use-angle=metal"]
      : ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 512, height: 336 } });
  page.on("pageerror", console.error);
  await page.setContent("<style>body{margin:0}</style>");
  await page.addScriptTag({ content: outputFiles[0].text });
  for (let i = 0; i < 10; i++) {
    await page.evaluate((i) => window.renderPlace(i), i);
    await page.screenshot({
      path: "public/places/" + (i + 1) + ".jpg",
      quality: 90,
    });
  }
} finally {
  await browser.close();
}

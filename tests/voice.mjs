import { chromium } from "playwright";
import assert from "node:assert/strict";
import { resolve } from "node:path";
const browser = await chromium.launch({
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--use-file-for-fake-audio-capture=" + resolve(process.argv[2]) + "%noloop",
  ],
});
try {
  const page = await browser.newPage();
  page.on("pageerror", console.error);
  await page.goto(process.env.GAME_URL || "http://127.0.0.1:3018");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.locator("canvas").waitFor();
  await page.getByText("1s", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Enable voice" }).click();
  if (process.argv.includes("--manual")) {
    await page.getByRole("button", { name: "Record word" }).click();
    await page.getByText(/2\/6 · Say/).waitFor({ timeout: 3000 });
    console.log("Manual recording advanced to Down");
  }
  const words = [];
  let previous = "",
    pickup = false;
  for (let i = 0; i < 170; i++) {
    const status = await page
      .locator(".panel h2:last-of-type,.status")
      .allTextContents();
    const current = status.at(-1);
    if (previous !== current) {
      console.log(i, current);
      previous = current;
      if (["Up", "Down", "Left", "Right", "Stop", "Run"].includes(current))
        words.push(current);
    }
    if (await page.getByText("1 / 10").count()) pickup = true;
    if (words.length === 7) break;
    await page.waitForTimeout(95);
  }
  assert.deepEqual(words, [
    "Up",
    "Stop",
    "Right",
    "Down",
    "Left",
    "Run",
    "Stop",
  ]);
  assert.ok(pickup);
} finally {
  await browser.close();
}

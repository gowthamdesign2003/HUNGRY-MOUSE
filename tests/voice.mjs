import { chromium } from "playwright";
import assert from "node:assert/strict";
import { setupAudio, train } from "./speech.mjs";
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on("pageerror", console.error);
  await setupAudio(page);
  await page.goto(process.env.GAME_URL || "http://127.0.0.1:3018");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.locator("canvas").waitFor();
  await page.getByText("1s", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Enable voice" }).click();
  await train(page, "Finish");
  await page.getByRole("button", { name: "Disable voice" }).waitFor();
  await page.evaluate(() => {
    for (let i = 6; i < 13; i++)
      setTimeout(() => window.speak(i), 1200 * (i - 6));
  });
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

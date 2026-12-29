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
  await page.evaluate(
    (interval) => {
      window.delays = [];
      const status = document.querySelector(".status");
      new MutationObserver(() => {
        if (
          window.endOfWord &&
          /^(Up|Down|Left|Right|Stop|Run)$/.test(status.textContent)
        ) {
          window.delays.push([
            status.textContent,
            window.endOfWord(window.delays.length),
          ]);
        }
      }).observe(status, {
        childList: true,
        subtree: true,
        characterData: true,
      });
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
        if (
          window.endOfWord &&
          window.firstMove === undefined &&
          image.width === 640 &&
          args[0] === 0 &&
          args[1] === 0 &&
          args[2] === 320 &&
          this.getTransform().f < 459
        )
          window.firstMove = window.endOfWord();
        return draw.call(this, image, ...args);
      };
      for (let i = 6; i < 13; i++)
        setTimeout(
          () => window.speak(i),
          i === 6 ? 0 : 1200 + interval * (i - 7),
        );
    },
    process.argv.includes("--rapid") ? 650 : 1200,
  );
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
  console.log(
    await page.evaluate(() => ({
      firstMotionMs: window.firstMove,
      commandMs: window.delays,
    })),
  );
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

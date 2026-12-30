import { chromium } from "playwright";
import assert from "node:assert/strict";
import { setupAudio, train } from "./speech.mjs";
const browser = await chromium.launch({
  args: [
    ...(process.platform === "darwin"
      ? ["--enable-gpu", "--use-angle=metal"]
      : ["--enable-unsafe-swiftshader"]),
  ],
});
try {
  const page = await browser.newPage({ viewport: { width: 720, height: 480 } });
  page.on("pageerror", console.error);
  await setupAudio(page);
  await page.goto(process.env.GAME_URL || "http://127.0.0.1:3018");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.getByRole("button", { name: "Stage 10 Midnight House" }).click();
  await page.locator("canvas").waitFor();
  await page.locator(".loading").waitFor({ state: "hidden" });
  await page.getByRole("button", { name: "Enable voice" }).click();
  await train(page, "Finish");
  await page.getByRole("button", { name: "Disable voice" }).waitFor();
  if (process.argv.includes("--directions")) {
    const results = await page.evaluate(async () => {
      const marker = document.querySelector(
        "svg[aria-label='House map'] circle:last-child",
      );
      const pos = () => [
        Number(marker.getAttribute("cx")),
        Number(marker.getAttribute("cy")),
      ];
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const results = [];
      for (const i of [8, 10, 6, 9]) {
        const start = pos();
        window.speak(i);
        await wait(590);
        const direction = document.querySelector(".recognized").textContent;
        window.speak(7);
        await wait(750);
        const stop = document.querySelector(".recognized").textContent;
        const end = pos();
        await wait(260);
        results.push({ start, direction, stop, end, rest: pos() });
      }
      return results;
    });
    console.log(results);
    for (const [j, r] of results.entries()) {
      assert.equal(r.direction, ["Right", "Left", "Up", "Down"][j]);
      assert.equal(r.stop, "Stop");
      assert.deepEqual(r.end, r.rest);
      const axis = j < 2 ? 0 : 1;
      assert.ok((r.end[axis] - r.start[axis]) * [1, -1, -1, 1][j] > 1.2);
    }
  } else {
    await page.evaluate(
      (interval) => {
        window.delays = [];
        const status = document.querySelector(".recognized");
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
        const marker = document.querySelector(
          "svg[aria-label='House map'] circle:last-child",
        );
        new MutationObserver(() => {
          if (
            window.endOfWord &&
            window.firstMove === undefined &&
            Number(marker.getAttribute("cy")) < 7
          )
            window.firstMove = window.endOfWord();
        }).observe(marker, { attributes: true });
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
      const status = await page.locator(".recognized").allTextContents();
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
  }
} finally {
  await browser.close();
}

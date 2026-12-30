import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  args: [
    ...(process.platform === "darwin"
      ? ["--enable-gpu", "--use-angle=metal"]
      : ["--enable-unsafe-swiftshader"]),
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1152, height: 648 },
  });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e);
    errors.push(e);
  });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto(process.env.GAME_URL || "http://127.0.0.1:3018");
  await page.waitForTimeout(1000);
  if (process.env.CAPTURE) await page.screenshot({ path: "menu-test.png" });
  await click("How to play");
  await click("Close");
  await click("Play");
  assert.equal(await page.locator(".stage-card").count(), 10);
  if (process.env.CAPTURE) {
    await page.waitForTimeout(700);
    await page.screenshot({ path: "stages-test.png" });
  }
  await click("Stage 1 First Steps");
  await page.locator(".loading").waitFor({ state: "hidden" });
  if (process.env.CAPTURE) {
    await page.waitForTimeout(550);
    await page.screenshot({ path: "cottage-test.png" });
  }
  await page.keyboard.down("ArrowUp");
  await page.getByText("Cheese secured!").waitFor();
  await page.keyboard.up("ArrowUp");
  await click("Next stage");
  await page.getByText("2 · Starlight Inn").waitFor();
  await click("Pause");
  await click("Select stage");
  await page.getByText("3/30").waitFor();
  for (let i = 3; i < 10; i++) {
    await page
      .locator(".stage-card")
      .nth(i - 1)
      .click();
    await page.locator("canvas").waitFor();
    await page.locator(".loading").waitFor({ state: "hidden" });
    await page.getByText("1s", { exact: true }).waitFor();
    if (process.env.CAPTURE)
      await page.screenshot({ path: "place" + i + "-test.png" });
    await click("Pause");
    await click("Select stage");
  }
  await click("Stage 10 Midnight House");
  await page.locator("canvas").waitFor();
  await page.locator(".loading").waitFor({ state: "hidden" });
  await page.waitForTimeout(1500);
  if (process.env.CAPTURE) await page.screenshot({ path: "game-test.png" });
  if (process.env.CAPTURE) {
    console.log(
      await page.evaluate(async () => {
        const gl = document.querySelector("canvas").getContext("webgl2");
        const renderer = gl.getParameter(
          gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
        );
        let frames = 0,
          drawn = false;
        const draw = gl.drawArrays;
        gl.drawArrays = function (...args) {
          drawn = true;
          return draw.apply(this, args);
        };
        const start = performance.now();
        while (performance.now() - start < 3000) {
          await new Promise(requestAnimationFrame);
          if (drawn) frames++;
          drawn = false;
        }
        gl.drawArrays = draw;
        return {
          renderer,
          width: gl.drawingBufferWidth,
          height: gl.drawingBufferHeight,
          fps: Math.round((frames * 1000) / (performance.now() - start)),
        };
      }),
    );
    for (let i = 0; i < 7; i++) await page.getByLabel("Zoom out").click();
    await page.waitForTimeout(700);
    await page.screenshot({ path: "overview-test.png" });
  }
  await page.keyboard.down("ArrowUp");
  await page.getByText("1 / 10").waitFor();
  await page.keyboard.up("ArrowUp");
  await click("Pause");
  await click("Resume");
  await click("Enable voice");
  await page.getByText("Voice setup").waitFor();
  await click("Use manual controls");
  await page.setViewportSize({ width: 390, height: 844 });
  await click("Pause");
  await click("Retry");
  await page.locator(".loading").waitFor({ state: "hidden" });
  await page.waitForTimeout(1500);
  assert.equal(await page.locator("canvas").count(), 1);
  await click("Pause");
  await click("Menu");
  await page.getByRole("button", { name: "Play", exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log("Browser smoke passed");
} finally {
  await browser.close();
}

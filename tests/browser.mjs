import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1152, height: 648 },
  });
  page.setDefaultTimeout(6500);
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
  await page.locator("canvas").waitFor();
  await page.getByText("1s", { exact: true }).waitFor();
  if (process.env.CAPTURE) await page.screenshot({ path: "game-test.png" });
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
  await page.getByText("1s", { exact: true }).waitFor();
  assert.equal(await page.locator("canvas").count(), 1);
  await click("Pause");
  await click("Menu");
  await page.getByRole("button", { name: "Play", exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log("Browser smoke passed");
} finally {
  await browser.close();
}

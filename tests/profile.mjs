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
  page.setDefaultTimeout(15000);
  page.on("pageerror", console.error);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await setupAudio(page);
  await page.goto(process.env.GAME_URL || "http://127.0.0.1:3018");
  await click("Voice setup");
  await click("Start training");
  await train(page, "Save voice");
  await page.getByText(/Voice saved/).waitFor();
  await click("Close");
  await page.getByRole("button", { name: "Voice on" }).waitFor();
  await page.reload();
  await click("My voice");
  await click("Turn voice on");
  await click("Play");
  await click("Stage 1 First Steps");
  await page.getByRole("button", { name: "Disable voice" }).waitFor();
  await page.evaluate(() => window.speak(6));
  await page.getByText("1 / 3").waitFor({ timeout: 20000 });
  await click("Pause");
  await click("Menu");
  await click("Voice on");
  await click("Delete voice profile");
  await click("Close");
  await page.reload();
  await page.getByRole("button", { name: "Voice setup" }).waitFor();
  assert.equal(await page.getByRole("button", { name: "My voice" }).count(), 0);
  console.log("Profile saved, restored, used for pickup and deleted");
} finally {
  await browser.close();
}

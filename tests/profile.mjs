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
  page.setDefaultTimeout(15000);
  page.on("pageerror", console.error);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto(process.env.GAME_URL || "http://127.0.0.1:3018");
  await click("Voice setup");
  await click("Train and save");
  await page.getByText(/Voice saved/).waitFor();
  await click("Close");
  await page.getByRole("button", { name: "Voice on" }).waitFor();
  await page.reload();
  await click("My voice");
  await click("Turn voice on");
  await click("Play");
  await page.getByRole("button", { name: "Disable voice" }).waitFor();
  await page.getByText("1 / 10").waitFor({ timeout: 5000 });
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

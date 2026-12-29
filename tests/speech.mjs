import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

// Route prerecorded words through a real Web Audio stream on each button press.
export async function setupAudio(page) {
  await page.addInitScript((base64) => {
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext();
      const dest = ctx.createMediaStreamDestination();
      const data = await ctx.decodeAudioData(
        Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)).buffer,
      );
      const samples = data.getChannelData(0);
      const words = [];
      for (let i = 0; i < samples.length; i++) {
        if (Math.abs(samples[i]) < 0.001) continue;
        const t = i / data.sampleRate;
        if (!words.length || t - words.at(-1).end > 0.32)
          words.push({ start: t, end: t });
        words.at(-1).end = t;
      }
      const ends = [];
      window.speak = (i) => {
        const word = words[i];
        const source = ctx.createBufferSource();
        source.buffer = data;
        source.connect(dest);
        if (i >= 6) {
          ends.push(ctx.currentTime + 0.26 + word.end - word.start);
          window.endOfWord = (index = 0) =>
            Math.round((ctx.currentTime - ends[index]) * 1000);
        }
        source.start(
          ctx.currentTime + 0.22,
          word.start - 0.04,
          word.end - word.start + 0.1,
        );
      };
      return dest.stream;
    };
  }, readFileSync(process.argv[2]).toString("base64"));
}
export async function train(page, finish) {
  const button = (name) => page.getByRole("button", { name, exact: true });
  for (let i = 0; i < 6; i++) {
    const word = ["Up", "Down", "Left", "Right", "Stop", "Run"][i];
    const title = page.getByText(new RegExp(i + 1 + "/6 · Say “" + word + "”"));
    await title.waitFor();
    assert.equal(await button("Next").count(), 0);
    await button("Record word").click();
    await page.evaluate((n) => window.speak(n), i);
    const next = button(i === 5 ? finish : "Next");
    await next.waitFor({ timeout: 4000 });
    if (i === 0) {
      await button("Record again").click();
      await page.evaluate(() => window.speak(0));
      await next.waitFor({ timeout: 4000 });
      await page.waitForTimeout(500);
    }
    assert.ok(await title.isVisible());
    await next.click();
  }
}

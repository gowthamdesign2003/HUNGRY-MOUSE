import { chromium } from "playwright";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { train } from "./speech.mjs";

const [folder, run, mode = "commands", speaker = "3c257192"] =
  process.argv.slice(2);
const names = ["Up", "Down", "Left", "Right", "Stop", "Run"];
const clips = [0, 1, 2].flatMap((take) =>
  names.map((name) => {
    const dir = folder + "/" + name.toLowerCase();
    const file =
      name === "Run"
        ? run
        : dir +
          "/" +
          readdirSync(dir)
            .filter((f) => f.startsWith(speaker + "_"))
            .sort()[take];
    return readFileSync(file).toString("base64");
  }),
);
const browser = await chromium.launch({
  args:
    process.platform === "darwin"
      ? ["--enable-gpu", "--use-angle=metal"]
      : ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  page.setDefaultTimeout(12000);
  page.on("pageerror", console.error);
  await page.addInitScript(
    async ({ clips, names }) => {
      const ctx = new AudioContext();
      const buffers = Promise.all(
        clips.map(async (encoded) => {
          const data = await ctx.decodeAudioData(
            Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)).buffer,
          );
          const audio = data.getChannelData(0);
          let peak = 0,
            start = 0,
            end = audio.length;
          for (const v of audio) peak = Math.max(peak, Math.abs(v));
          while (Math.abs(audio[start]) < peak * 0.04) start++;
          while (Math.abs(audio[end - 1]) < peak * 0.04) end--;
          return {
            data,
            offset: start / data.sampleRate,
            length: (end - start) / data.sampleRate,
          };
        }),
      );
      window.logs = [];
      window.events = [];
      window.heard = [];
      new PerformanceObserver((list) => {
        for (const e of list.getEntries())
          if (e.name.startsWith("heard:"))
            window.heard.push([e.name.slice(6), Math.round(e.startTime)]);
      }).observe({ type: "mark" });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries())
          if (e.name.startsWith("voice:"))
            window.events.push([
              e.name.slice(6),
              Math.round(e.startTime),
              +e.duration.toFixed(1),
            ]);
      }).observe({ type: "measure" });
      navigator.mediaDevices.getUserMedia = async () => {
        await ctx.resume();
        const dest = ctx.createMediaStreamDestination();
        const sounds = await buffers;
        window.track = dest.stream.getAudioTracks()[0];
        window.speak = (i, delay = i < 6 ? 0.22 : 0, volume = 0.25) => {
          const { data, offset, length } = sounds[i];
          const source = ctx.createBufferSource(),
            gain = ctx.createGain();
          source.buffer = data;
          gain.gain.value = volume;
          source.connect(gain).connect(dest);
          const lead = Math.min(0.025, offset);
          source.start(
            ctx.currentTime + delay,
            offset - lead,
            length + lead + 0.02,
          );
          if (i >= 6)
            window.logs.push([
              names[i % 6],
              Math.round(performance.now() + (delay + lead) * 1000),
              Math.round(length * 1000),
            ]);
          return length + lead + 0.02;
        };
        return dest.stream;
      };
    },
    { clips, names },
  );
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto(process.env.GAME_URL || "http://127.0.0.1:3018");
  await click("Play");
  await click(
    mode === "stage" ? "Stage 4 Sugar Bakery" : "Stage 2 Starlight Inn",
  );
  await page.locator("canvas").waitFor();
  await page.locator(".loading").waitFor({ state: "hidden" });
  await click("Enable voice");
  await train(page, "Finish");
  await page.getByRole("button", { name: "Disable voice" }).waitFor();
  const log = await page.evaluate(async (mode) => {
    const labels = [];
    const status = document.querySelector(".recognized");
    new MutationObserver(() =>
      labels.push([status.textContent, Math.round(performance.now())]),
    ).observe(status, { childList: true, characterData: true, subtree: true });
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const pos = () => {
      const m = document.querySelector(
        "svg[aria-label='House map'] circle:last-child",
      );
      return [+m?.getAttribute("cx"), +m?.getAttribute("cy")];
    };
    const positions = [];
    if (mode === "stage") {
      // Start in the cafe and turn just south of the patrolling cat.
      const travel = async (i, axis, target, sign, anticipate = 0.65) => {
        window.speak(i);
        const start = performance.now();
        while ((target - pos()[axis]) * sign > anticipate) {
          if (performance.now() - start > 4000) break;
          await wait(10);
        }
        positions.push(pos());
      };
      await travel(6, 1, -2.6, -1);
      await travel(8, 0, -8, -1);
      await travel(6, 1, -11, -1);
      await travel(9, 0, 0.83, 1);
      window.speak(6);
      await wait(1800);
    } else {
      for (const i of [
        6, 10, 7, 10, 8, 10, 9, 11, 10, 12, 16, 13, 16, 14, 16, 15, 17, 16,
      ]) {
        await wait(window.speak(i) * 1000 + 360);
        positions.push(pos());
      }
      let t = 0;
      for (const i of [9, 8, 6, 7, 10, 6, 6, 10, 10])
        t += window.speak(i, t, 0.08) + 0.08;
      await wait(t * 1000 + 500);
      const old = window.track;
      old.stop();
      await wait(950);
      if (old === window.track) throw Error("Microphone did not reconnect");
      await wait(window.speak(9) * 1000 + 140);
      await wait(window.speak(10) * 1000 + 200);
      const stopped = pos();
      await wait(300);
      if (String(stopped) !== String(pos())) throw Error("movement after Stop");
    }
    return {
      logs: window.logs,
      events: window.events,
      heard: window.heard,
      positions,
      labels,
    };
  }, mode);
  console.log(JSON.stringify(log));
  const counts = log.logs.map(([name, start], i) => {
    const results = log.heard.filter(
      ([, ms]) =>
        ms >= start - 20 && ms < (log.logs[i + 1]?.[1] ?? Infinity) - 20,
    );
    return results.length === 1 && results[0][0] === name;
  });
  console.log(
    "Correct",
    counts.filter(Boolean).length,
    "/",
    counts.length,
    "Errors",
    log.logs.filter((_, i) => !counts[i]),
  );
  assert.deepEqual(
    log.heard.map((e) => e[0]),
    log.logs.map((e) => e[0]),
  );
  assert.ok(counts.every(Boolean));
  const summary = (values) => {
    const sorted = values.slice().sort((a, b) => a - b);
    const percentile = (p) => sorted[Math.ceil(sorted.length * p) - 1];
    return {
      count: values.length,
      median: percentile(0.5),
      p95: percentile(0.95),
      max: sorted.at(-1),
    };
  };
  console.log(
    "Detection to physics (ms)",
    summary(log.events.map((e) => e[2])),
  );
  console.log(
    "Scheduled speech onset to detection (ms)",
    summary(log.heard.map((e, i) => e[1] - log.logs[i][1])),
  );
  if (mode === "commands") {
    for (const name of names)
      assert.ok(
        log.events.some(([word]) => word === name),
        "Missing action " + name,
      );
    // The last rapid sequence contains Up, Up, Stop, Stop. Repetitions
    // must be recognized but must not reapply the same active control.
    for (const i of [24, 26])
      assert.ok(!log.events.some(([, start]) => start === log.heard[i][1]));
    const p = log.positions;
    assert.ok(
      p[0][1] < 7 &&
        p[2][1] > p[1][1] &&
        p[4][0] < p[3][0] &&
        p[6][0] > p[5][0],
    );
  }
  assert.ok(log.events.length);
  assert.ok(log.events.every((e) => e[2] < 200));
  if (mode === "stage")
    await page.getByText("Cheese secured!").waitFor({ timeout: 2500 });
} finally {
  await browser.close();
}

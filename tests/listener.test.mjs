import test from "node:test";
import assert from "node:assert/strict";
import { listen } from "../voice/listener.ts";

test("late inference cannot undo a turn, override manual input or survive shutdown", async (t) => {
  let now = 100,
    poll,
    speaking = false;
  t.mock.method(performance, "now", () => now);
  t.mock.method(globalThis, "setInterval", (fn) => {
    poll = fn;
    return 0;
  });
  const original = globalThis.AudioContext;
  const stub = !globalThis.navigator;
  if (stub) globalThis.navigator = {};
  const media = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
  t.after(() => {
    if (original) globalThis.AudioContext = original;
    else delete globalThis.AudioContext;
    if (media) Object.defineProperty(navigator, "mediaDevices", media);
    else delete navigator.mediaDevices;
    if (stub) delete globalThis.navigator;
  });
  const track = { readyState: "live", stop() {} };
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      getUserMedia: async () => ({
        getAudioTracks: () => [track],
        getTracks: () => [track],
      }),
    },
  });
  globalThis.AudioContext = class {
    sampleRate = 48000;
    state = "running";
    async resume() {}
    close() {}
    connect() {
      return this;
    }
    createGain() {
      return { gain: {}, connect() {} };
    }
    createMediaStreamSource() {
      return this;
    }
    createAnalyser() {
      return this;
    }
    frequencyBinCount = 1024;
    getFloatTimeDomainData(wave) {
      wave.fill(speaking ? 0.1 : 0);
    }
    getFloatFrequencyData(freq) {
      freq.fill(-35);
    }
  };
  const pending = [],
    words = [];
  const noop = () => {};
  const session = await listen(
    (w) => words.push(w),
    noop,
    noop,
    noop,
    () => new Promise((r) => pending.push(r)),
  );
  function utter() {
    speaking = true;
    for (let i = 0; i < 20; i++) {
      now += 10;
      poll();
    }
    speaking = false;
    for (let i = 0; i < 7; i++) {
      now += 10;
      poll();
    }
  }
  utter();
  speaking = true;
  now += 10;
  poll();
  pending.shift()("Left");
  await Promise.resolve();
  utter();
  pending.shift()("Stop");
  await Promise.resolve();
  utter();
  session.invalidate();
  pending.shift()("Right");
  await Promise.resolve();
  utter();
  now += 200;
  pending.shift()("Up");
  await Promise.resolve();
  utter();
  session.close();
  pending.shift()("Down");
  await Promise.resolve();
  assert.deepEqual(words, ["Stop"]);
});

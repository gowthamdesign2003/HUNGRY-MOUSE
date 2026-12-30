export const commands = ["Up", "Down", "Left", "Right", "Stop", "Run"] as const;
export type Command = (typeof commands)[number];
export type Classifier = (sample: number[]) => Promise<Command | undefined>;

// Time-normalize each utterance to 32 frames x 32 spectral bands.
export function features(frames: number[][]) {
  return Array.from(
    { length: 32 },
    (_, i) => frames[Math.floor((i * frames.length) / 32)],
  ).flat();
}
export function match(x: number[], templates: number[][]) {
  const ranked = templates
    .map((t, i) => ({
      i,
      d: t.reduce((sum, v, j) => sum + (v - x[j]) ** 2, 0) / 32,
    }))
    .sort((a, b) => a.d - b.d);
  return ranked.length === 6 &&
    ranked[0].d < 0.42 &&
    ranked[0].d < ranked[1].d * 0.96
    ? commands[ranked[0].i]
    : undefined;
}
// Compare speech so far with the beginnings of saved words at several
// speaking rates. A close race waits for more audio or the full-word matcher.
export function prefixMatch(sample: number[][], templates: number[][]) {
  if (sample.length < 9 || templates.length !== commands.length) return;
  const scores = templates
    .map((t, i) => {
      let best = Infinity;
      for (let length = 6; length <= 32; length += 2) {
        let cost = 0;
        for (let j = 0; j < 12; j++) {
          const frame = sample[Math.floor((j * sample.length) / 12)];
          const offset = 32 * Math.floor((j * length) / 12);
          for (let b = 0; b < 32; b++) cost += (frame[b] - t[offset + b]) ** 2;
          if (cost >= best) break;
        }
        best = Math.min(best, cost);
      }
      return { word: commands[i], cost: best / 12 };
    })
    .sort((a, b) => a.cost - b.cost);
  const first = scores[0];
  if (
    first.cost < 0.22 &&
    first.cost < scores[1].cost * (first.word === "Stop" ? 0.78 : 0.64)
  )
    return first.word;
}
export type Session = {
  close: () => void;
  manual: () => void;
  confirm: () => void;
};
export async function listen(
  onWord: (c: Command) => void,
  level: (n: number) => void,
  progress: (i: number) => void,
  hint: (s: string) => void,
  classify?: Classifier,
  profile?: number[][],
  onLearn?: (samples: number[][]) => void,
  review?: (ready: boolean) => void,
): Promise<Session> {
  if (!navigator.mediaDevices?.getUserMedia)
    throw new Error(
      "Open this game in a browser on localhost or HTTPS with microphone access.",
    );
  // Start audio from the button gesture before the permission dialog can take focus.
  const ctx = new AudioContext({ latencyHint: "interactive" });
  let stream: MediaStream | undefined;
  const close = () => {
    stream?.getTracks().forEach((t) => t.stop());
    void ctx.close();
  };
  try {
    void ctx.resume().catch(() => {});
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: false,
      },
    });
    const source = ctx.createMediaStreamSource(stream);
    const fft = ctx.createAnalyser();
    fft.fftSize = 2 ** Math.round(Math.log2(ctx.sampleRate * 0.032));
    fft.smoothingTimeConstant = 0;
    source.connect(fft);
    const silent = ctx.createGain();
    silent.gain.value = 0;
    fft.connect(silent).connect(ctx.destination);
    const wave = new Float32Array(fft.fftSize),
      freq = new Float32Array(fft.frequencyBinCount);
    const bin = fft.fftSize / ctx.sampleRate;
    const templates: number[][] = profile ?? [];
    const warmup: number[] = [];
    // Keep the same FFT window and normalized templates for saved profiles.
    const pollMs = 10;
    const endSilenceMs = 80;
    const maxFrames = 1500 / pollMs;
    const warmupFrames = 400 / pollMs;
    let floor = 0.0003,
      frames: { rms: number; bands: number[] }[] = [],
      silence = 0,
      closed = false,
      until = 0,
      manualEnd = 0,
      last = performance.now();
    let candidate: Command | undefined;
    let dispatched = false;
    const reset = () => {
      candidate = undefined;
      dispatched = false;
      frames = [];
      silence = 0;
      manualEnd = 0;
      last = performance.now();
    };
    let pending: number[] | undefined;
    const waiting = () => !classify && templates.length < commands.length;
    const prompt = () =>
      hint(waiting() ? "Tap Record word, then speak once." : "Listening…");
    const confirm = () => {
      if (closed || !pending || !waiting()) return;
      templates.push(pending);
      pending = undefined;
      review?.(false);
      if (!waiting()) onLearn?.(templates);
      if (!closed) {
        progress(templates.length);
        prompt();
      }
    };
    const manual = () => {
      if (closed || manualEnd) return;
      pending = undefined;
      review?.(false);
      void ctx.resume();
      reset();
      until = last + 100;
      manualEnd = last + 1600;
      hint("Recording now · say the word once");
    };
    const timer = setInterval(() => {
      fft.getFloatTimeDomainData(wave);
      const rms = Math.sqrt(wave.reduce((s, v) => s + v * v, 0) / wave.length);
      level(rms);
      const now = performance.now();
      if (ctx.state !== "running") {
        hint("Audio paused. Tap Record word to resume.");
        return;
      }
      if (warmup.length < warmupFrames && !manualEnd) {
        warmup.push(rms);
        if (warmup.length === warmupFrames) {
          floor = Math.max(
            0.0001,
            warmup.sort((a, b) => a - b)[warmupFrames / 2 - 1],
          );
          progress(classify ? 6 : templates.length);
          prompt();
        }
        return;
      }
      if (waiting() && !manualEnd) return;
      if (now < until) return;
      const gate = Math.max(0.00045, floor * 2.4);
      if (manualEnd || rms > gate) {
        if (!frames.length && !manualEnd) hint("Hearing you…");
        silence = 0;
        fft.getFloatFrequencyData(freq);
        const peak = Math.max(...freq);
        const bands = Array.from({ length: 32 }, (_, i) => {
          const low = Math.round((62.5 + i * 187.5) * bin),
            high = Math.round((62.5 + (i + 1) * 187.5) * bin);
          return (
            Math.max(0, 45 + Math.max(...freq.subarray(low, high)) - peak) || 0
          );
        });
        const norm = Math.hypot(...bands) || 1;
        frames.push({ rms, bands: bands.map((v) => v / norm) });
        if (
          !manualEnd &&
          !classify &&
          !dispatched &&
          frames.length >= 10 &&
          frames.length % 2 === 0
        ) {
          const cutoff = Math.max(
            gate,
            0.06 * Math.max(...frames.map((f) => f.rms)),
          );
          const word = prefixMatch(
            frames.filter((f) => f.rms >= cutoff).map((f) => f.bands),
            templates,
          );
          if (word && candidate === word) {
            dispatched = true;
            onWord(word);
          }
          candidate = word;
        }
      } else {
        silence++;
        if (!frames.length)
          floor = Math.max(0.0001, 0.985 * floor + 0.015 * rms);
        if (!frames.length && now - last > 3600) {
          hint(
            rms < 0.00002
              ? "No signal. Check your input device and mute switch."
              : "Try Record word and speak closer to the mic.",
          );
          last = now;
        }
      }
      if (
        manualEnd
          ? now < manualEnd
          : !frames.length ||
            (silence * pollMs < endSilenceMs && frames.length < maxFrames)
      )
        return;
      if (dispatched) {
        reset();
        return;
      }
      const peak = Math.max(...frames.map((f) => f.rms));
      const min = Math.max(0.00008, peak * 0.06, manualEnd ? 0 : gate);
      const sample = frames.filter((f) => f.rms >= min).map((f) => f.bands);
      const recording = !!manualEnd;
      const sustained = !manualEnd && frames.length >= maxFrames;
      if (sustained)
        floor = Math.max(
          floor,
          frames.map((f) => f.rms).sort((a, b) => a - b)[
            Math.floor(maxFrames / 3)
          ],
        );
      reset();
      if (
        sustained ||
        sample.length * pollMs < 50 ||
        (recording && peak < Math.max(0.00015, floor * 1.5))
      ) {
        hint(
          sustained
            ? "Too much background noise. Try Record word."
            : recording
              ? "Too quiet or short. Tap Record word to retry."
              : "Too quiet or short. Say it again.",
        );
        return;
      }
      const x = features(sample);

      hint("Listening…");
      if (classify)
        void classify(x).then((c) => {
          if (c && !closed) onWord(c);
        });
      else if (waiting()) {
        pending = x;
        review?.(true);
        hint("Recorded. Keep this take or try again.");
      } else {
        const c = match(x, templates);
        if (c) onWord(c);
        else hint("Try again");
      }
    }, pollMs);
    return {
      manual,
      confirm,
      close: () => {
        closed = true;
        clearInterval(timer);
        close();
        level(0);
      },
    };
  } catch (e) {
    close();
    throw e;
  }
}

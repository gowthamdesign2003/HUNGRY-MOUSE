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
export async function listen(
  onWord: (c: Command) => void,
  level: (n: number) => void,
  progress: (i: number) => void,
  classify?: Classifier,
) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, autoGainControl: false },
  });
  const stop = () => stream.getTracks().forEach((t) => t.stop());
  try {
    const ctx = new AudioContext({ sampleRate: 16000 });
    await ctx.resume();
    const fft = ctx.createAnalyser();
    fft.fftSize = 512;
    fft.smoothingTimeConstant = 0;
    ctx.createMediaStreamSource(stream).connect(fft);
    const wave = new Float32Array(512),
      freq = new Float32Array(256);
    let frames: number[][] = [],
      silence = 0,
      closed = false,
      until = 0;
    const templates: number[][] = [];
    progress(classify ? 6 : 0);
    const timer = setInterval(() => {
      fft.getFloatTimeDomainData(wave);
      const rms = Math.sqrt(wave.reduce((s, v) => s + v * v, 0) / 512);
      level(rms);
      if (performance.now() < until) return;
      if (rms > 0.012) {
        silence = 0;
        fft.getFloatFrequencyData(freq);
        const bands = Array.from({ length: 32 }, (_, i) =>
          Math.max(0, 75 + Math.max(...freq.subarray(2 + i * 6, 8 + i * 6))),
        );
        const norm = Math.hypot(...bands) || 1;
        frames.push(bands.map((x) => x / norm));
      } else silence++;
      if (frames.length && (silence >= 6 || frames.length >= 60)) {
        const sample = frames;
        frames = [];
        if (sample.length < 5 || sample.length >= 60) return;
        const x = features(sample);
        until = performance.now() + 240;
        if (classify)
          void classify(x).then((c) => {
            if (c && !closed) onWord(c);
          });
        else if (templates.length < 6) progress(templates.push(x));
        else {
          const c = match(x, templates);
          if (c) onWord(c);
        }
      }
    }, 20);
    return () => {
      closed = true;
      clearInterval(timer);
      stop();
      void ctx.close();
      level(0);
    };
  } catch (e) {
    stop();
    throw e;
  }
}

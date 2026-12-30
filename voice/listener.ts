import { capture } from "./capture";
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
  if (sample.length < 7 || templates.length !== commands.length) return;
  const scores = templates
    .map((t, i) => {
      let best = Infinity;
      // Allow a few frames of variation at onset (breath or a soft consonant).
      for (let shift = -2; shift <= 4; shift += 2) {
        const trim = Math.max(0, -shift),
          skip = Math.max(0, shift);
        for (
          let length = 6;
          length <= Math.min(32 - skip, sample.length * 2);
          length += 2
        ) {
          let cost = 0;
          for (let j = 0; j < 12; j++) {
            const frame =
              sample[trim + Math.floor((j * (sample.length - trim)) / 12)];
            const offset = 32 * (skip + Math.floor((j * length) / 12));
            for (let b = 0; b < 32; b++)
              cost += (frame[b] - t[offset + b]) ** 2;
            if (cost >= best) break;
          }
          best = Math.min(best, cost);
        }
      }
      return { word: commands[i], cost: best / 12 };
    })
    .sort((a, b) => a.cost - b.cost);
  const first = scores[0];
  // Right and Run share the initial R. Require a distinctive vowel before
  // arming sprint, especially when only a short prefix is available.
  // A low, sustained onset alone is weak evidence for Left.
  if (first.word === "Left" && first.cost > 0.115 && sample.length < 20) return;
  if (first.word === "Run" && first.cost > (sample.length < 18 ? 0.045 : 0.1))
    return;
  if (
    (first.word === "Stop" || sample.length >= 12) &&
    first.cost < (first.word === "Stop" ? 0.26 : 0.15) &&
    first.cost < scores[1].cost * (first.word === "Stop" ? 0.8 : 0.72)
  )
    return first.word;
}
export type Session = {
  invalidate: () => void;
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
  interrupted?: () => void,
): Promise<Session> {
  if (!navigator.mediaDevices?.getUserMedia)
    throw new Error(
      "Open this game in a browser on localhost or HTTPS with microphone access.",
    );
  // Start audio from the button gesture before the permission dialog can take focus.
  const ctx = new AudioContext({ latencyHint: "interactive" });
  const options = {
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: false,
    },
  };
  let stream: MediaStream | undefined;
  let closed = false;
  function close() {
    closed = true;
    stream?.getTracks().forEach((t) => t.stop());
    void ctx.close();
  }
  try {
    void ctx.resume().catch(() => {});
    stream = await navigator.mediaDevices.getUserMedia(options);
    let source = ctx.createMediaStreamSource(stream);
    const fft = ctx.createAnalyser();
    const mic = capture(ctx, fft);
    source.connect(fft);
    const silent = ctx.createGain();
    silent.gain.value = 0;
    fft.connect(silent).connect(ctx.destination);
    const templates = profile?.slice() ?? [];
    let floor = 0.00015,
      peak = 0,
      lastVoice = 0,
      lastPoll = 0,
      until = 0,
      manualEnd = 0;
    let frames: { rms: number; bands: number[] }[] = [];
    let revision = 0;
    let candidate: Command | undefined;
    let dispatched: Command | undefined;
    let started = 0;
    const reset = () => {
      candidate = undefined;
      dispatched = undefined;
      frames = [];
      peak = 0;
      manualEnd = 0;
    };
    const invalidate = () => {
      revision++;
      reset();
      until = performance.now() + 45;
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
      until = performance.now() + 80;
      manualEnd = until + 1520;
      hint("Recording now · say the word once");
    };
    let offline = false,
      reconnecting = false,
      retryAt = 0;
    function recover(now: number) {
      if (!offline) {
        offline = true;
        invalidate();
        level(0);
        interrupted?.();
        hint("Audio paused. Reconnecting…");
      }
      if (now < retryAt || reconnecting) return;
      retryAt = now + 600;
      if (ctx.state !== "running") void ctx.resume().catch(() => {});
      if (stream?.getAudioTracks()[0]?.readyState === "live") return;
      reconnecting = true;
      void navigator.mediaDevices
        .getUserMedia(options)
        .then((next) => {
          if (closed) {
            next.getTracks().forEach((t) => t.stop());
            return;
          }
          const replacement = ctx.createMediaStreamSource(next);
          source.disconnect();
          stream = next;
          source = replacement;
          source.connect(fft);
        })
        .catch((e) => {
          if (closed) return;
          retryAt =
            performance.now() + (e.name === "NotAllowedError" ? 30000 : 1500);
          hint("Audio paused. Check microphone access.");
        })
        .finally(() => {
          reconnecting = false;
        });
    }
    function sample(min: number) {
      return frames.filter((f) => f.rms >= min).map((f) => f.bands);
    }
    // Track the quiet end of recent input even when a fan keeps the
    // initial gate open. Only update during long, nearly level sounds.
    const timer = setInterval(() => {
      const now = performance.now();
      const track = stream?.getAudioTracks()[0];
      if (
        ctx.state !== "running" ||
        track?.readyState !== "live" ||
        track.muted
      ) {
        recover(now);
        return;
      }
      if (offline) {
        offline = false;
        invalidate();
        prompt();
      }
      if (lastPoll && now - lastPoll > 180 && !manualEnd) {
        invalidate();
        interrupted?.();
      }
      lastPoll = now;
      const { rms, recent } = mic.energy();
      level(rms);
      const gate = Math.max(0.00025, floor * 2.1);
      const active = recent > Math.max(gate, peak * 0.035);
      if (!frames.length && !manualEnd) {
        // Slowly follow the background without learning a loud word as noise.
        floor = Math.max(0.00007, floor * 0.96 + 0.04 * Math.min(recent, gate));
      }
      if ((waiting() && !manualEnd) || now < until) return;
      if (manualEnd || active) {
        if (!frames.length) {
          revision++;
          started = now;
        }
        lastVoice = now;
        peak = Math.max(peak, rms);
        frames.push({ rms, bands: mic.spectrum() });
        if (!manualEnd && frames.length === 40) {
          const low = frames.map((f) => f.rms).sort((a, b) => a - b)[5];
          if (low > peak * 0.45) floor = Math.max(floor, low);
        }
        if (
          !manualEnd &&
          !classify &&
          !dispatched &&
          frames.length >= 8 &&
          frames.length % 2 === 0
        ) {
          const speech = sample(Math.max(gate, peak * 0.06));
          let word = prefixMatch(speech, templates);
          // A soft lead-in can mask the true onset. Retry only after a
          // distinct jump in energy. A sliding vowel alone can turn Right
          // into Down once the initial consonant leaves the window.
          if (!word && speech.length >= 20) {
            const onset = frames.findIndex(
              (frame, i) =>
                i >= 8 &&
                frame.rms >= peak * 0.5 &&
                frame.rms > frames[i - 2].rms * 2,
            );
            if (onset >= 0)
              word = prefixMatch(
                frames.slice(onset).map((f) => f.bands),
                templates,
              );
          }
          if (word && candidate === word) {
            dispatched = word;
            onWord(word);
          }
          candidate = word;
        }
      }
      if (
        manualEnd
          ? now < manualEnd
          : !frames.length ||
            (now - lastVoice <
              (dispatched === "Stop" && now - started < 350 ? 120 : 55) &&
              frames.length < 150)
      )
        return;
      if (dispatched) {
        reset();
        return;
      }
      const recording = !!manualEnd;
      const sustained = !recording && frames.length >= 150;
      const audio = sample(
        Math.max(0.00008, peak * 0.06, recording ? 0 : gate),
      );
      const quiet = peak < Math.max(0.00015, floor * 1.5);
      if (sustained)
        floor = Math.max(
          floor,
          frames.map((f) => f.rms).sort((a, b) => a - b)[45],
        );
      reset();
      if (sustained || audio.length < 5 || quiet) {
        if (recording) hint("Too quiet or short. Tap Record word to retry.");
        return;
      }
      const x = features(audio);
      if (classify) {
        const token = revision;
        void classify(x)
          .then((c) => {
            if (
              c &&
              !closed &&
              revision === token &&
              performance.now() - now < 160
            )
              onWord(c);
          })
          .catch(() => {
            if (!closed && token === revision) hint("Try again");
          });
      } else if (waiting()) {
        pending = x;
        review?.(true);
        hint("Recorded. Keep this take or try again.");
      } else {
        const c = match(x, templates);
        if (c) onWord(c);
        else if (audio.length >= 12) hint("Try again");
      }
    }, 10);
    progress(classify ? 6 : templates.length);
    prompt();
    return {
      manual,
      confirm,
      invalidate,
      close: () => {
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

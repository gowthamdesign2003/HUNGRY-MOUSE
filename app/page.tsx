"use client";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Mic,
  MicOff,
  BookOpen,
  X,
  Star,
  House,
  RotateCcw,
  ChevronUp,
  Footprints,
  Timer,
} from "lucide-react";
import type { Controls, Status } from "../game/scene";
import { commands, listen, type Command } from "../voice/listener";

const vectors: Record<string, { x: number; y: number }> = {
  Up: { x: 0, y: -1 },
  Down: { x: 0, y: 1 },
  Left: { x: -1, y: 0 },
  Right: { x: 1, y: 0 },
  Stop: { x: 0, y: 0 },
};
const keys: Record<string, string> = {
  w: "Up",
  s: "Down",
  a: "Left",
  d: "Right",
  ArrowUp: "Up",
  ArrowDown: "Down",
  ArrowLeft: "Left",
  ArrowRight: "Right",
};
const blank: Status = {
  count: 0,
  time: 0,
  hidden: false,
  result: "",
  alert: 0,
  stars: 0,
  spotted: false,
};
export default function Home() {
  const [round, start] = useState(0),
    [paused, pause] = useState(false),
    [help, show] = useState(false),
    [muted, mute] = useState(false);
  const [hud, set] = useState(blank),
    [mic, record] = useState(-1),
    [word, say] = useState(""),
    [ready, loaded] = useState(false);
  const screen = useRef<HTMLDivElement>(null),
    audio = useRef<AudioContext | null>(null),
    listener = useRef<(() => void) | null>(null);
  const control = useRef<Controls>({
    dir: vectors.Stop,
    run: false,
    noise: 0,
    paused: false,
  });
  const held = useRef(new Set<string>());
  const calibrating = mic >= 0 && mic < 6;
  const frozen = paused || help || mic === -2 || calibrating || !!hud.result;
  function tone(f = 490) {
    if (muted) return;
    const a = (audio.current ??= new AudioContext());
    const o = a.createOscillator(),
      g = a.createGain();
    o.frequency.value = f;
    o.frequency.exponentialRampToValueAtTime(f * 1.5, a.currentTime + 0.11);
    g.gain.value = 0.075;
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.2);
    o.connect(g).connect(a.destination);
    o.start();
    o.stop(a.currentTime + 0.21);
  }
  function stop() {
    control.current.dir = vectors.Stop;
    control.current.run = false;
    held.current.clear();
  }
  const generation = useRef(0);
  function disconnect() {
    generation.current++;
    listener.current?.();
    listener.current = null;
    record(-1);
    say("");
    stop();
  }
  function play(home = false) {
    tone();
    stop();
    set(blank);
    pause(false);
    loaded(false);
    if (home) disconnect();
    start((r) => (home ? 0 : r + 1));
  }
  function command(c: Command) {
    const input = control.current;
    if (input.paused) return;
    say(c);
    if (c === "Run") input.run = true;
    else {
      input.dir = vectors[c];
      if (c === "Stop") input.run = false;
    }
  }
  async function connect() {
    if (mic === 6) {
      disconnect();
      return;
    }
    stop();
    record(0);
    const id = ++generation.current;
    try {
      const release = await listen(
        command,
        (n) => (control.current.noise = n),
        (i) => {
          if (id === generation.current) record(i);
        },
      );
      if (id === generation.current) listener.current = release;
      else release();
    } catch {
      if (id === generation.current) record(-2);
    }
  }
  useEffect(
    () => () => {
      generation.current++;
      listener.current?.();
    },
    [],
  );
  useEffect(() => {
    if (hud.result) disconnect();
  }, [hud.result]);
  useEffect(() => {
    if (hud.count) tone(640 + hud.count * 36);
  }, [hud.count]);
  useEffect(() => {
    control.current.paused = frozen;
    if (frozen) stop();
  }, [frozen]);
  useEffect(() => {
    if (!round) return;
    let dead = false,
      destroy: (() => void) | undefined;
    import("../game/scene").then(({ mount }) => {
      if (!dead)
        destroy = mount(screen.current!, control.current, (s) => {
          loaded(true);
          set(s);
        });
    });
    function key(e: KeyboardEvent) {
      if (e.key === "Escape" && e.type === "keydown" && !e.repeat) {
        pause((p) => !p);
        return;
      }
      const name = keys[e.key] || keys[e.key.toLowerCase()];
      if (!name && e.key !== "Shift") return;
      e.preventDefault();
      if (control.current.paused) return;
      const active = held.current;
      if (e.type === "keydown") active.add(e.code);
      else active.delete(e.code);
      const down = (k: string) =>
        Number(
          active.has("Arrow" + k) ||
            active.has(
              "Key" +
                (
                  { Up: "W", Down: "S", Left: "A", Right: "D" } as Record<
                    string,
                    string
                  >
                )[k],
            ),
        );
      if (name)
        control.current.dir = {
          x: down("Right") - down("Left"),
          y: down("Down") - down("Up"),
        };
      control.current.run = e.shiftKey;
    }
    const blur = () => pause(true);
    window.addEventListener("blur", blur);
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    return () => {
      dead = true;
      destroy?.();
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", blur);
    };
  }, [round]);
  const sound = (
    <button
      className="orb"
      aria-label={muted ? "Enable sound" : "Mute sound"}
      onClick={() => mute(!muted)}
    >
      {muted ? <VolumeX /> : <Volume2 />}
    </button>
  );
  const info = (
    <button
      className="secondary"
      onClick={() => {
        tone();
        show(true);
      }}
    >
      <BookOpen /> How to play
    </button>
  );
  const modal = help || calibrating || mic === -2 || paused || hud.result;
  return (
    <main>
      {!round ? (
        <section className="menu">
          <div className="toolbar">
            {sound}
            <button
              className="orb"
              aria-label="Toggle fullscreen"
              onClick={() =>
                document.fullscreenElement
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen?.()
              }
            >
              <Maximize />
            </button>
          </div>
          <div className="dust">
            {Array.from({ length: 24 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: ((i * 37) % 96) + "%",
                  top: ((i * 53) % 99) + "%",
                  animationDelay: -i * 0.61 + "s",
                }}
              />
            ))}
          </div>
          <motion.div
            className="stack"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", duration: 0.72 }}
          >
            <h1 aria-label="Hungry Mouse">
              <span>HUNGRY</span>
              <span>MOUSE</span>
              <b>✦</b>
              <b>✦</b>
            </h1>
            <button className="gold" onClick={() => play()}>
              <Play fill="currentColor" />
              Play
            </button>
            {info}
          </motion.div>
        </section>
      ) : (
        <section className="game">
          <div ref={screen} className="absolute inset-0" />
          {!ready && <div className="loading">Sneaking into the kitchen…</div>}
          <div className="hud">
            <div className="pill">
              <i className="cheese" />
              {hud.count} / 10
            </div>
            <div className="pill">
              <Timer />
              {hud.time}s
            </div>
            <div className="status">
              {hud.alert ? (
                <strong>Alert {hud.alert}%</strong>
              ) : hud.hidden ? (
                "Hidden"
              ) : hud.count === 10 ? (
                "Escape ↗"
              ) : mic === 6 ? (
                word || "Listening"
              ) : (
                "Midnight Kitchen"
              )}
            </div>
            <button
              className={"orb " + (mic === 6 ? "live" : "")}
              aria-label={mic === 6 ? "Disable voice" : "Enable voice"}
              onClick={connect}
            >
              {mic === 6 ? <Mic /> : <MicOff />}
            </button>
            <button
              className="orb"
              aria-label="Pause"
              onClick={() => pause(true)}
            >
              <Pause fill="currentColor" />
            </button>
          </div>
          <div className="pad">
            {["Up", "Right", "Down", "Left", "Run"].map((d, i) => (
              <button
                className="orb"
                key={d}
                aria-label={d}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  if (i === 4) control.current.run = true;
                  else control.current.dir = vectors[d];
                }}
                onLostPointerCapture={() => {
                  if (i === 4) control.current.run = false;
                  else control.current.dir = vectors.Stop;
                }}
              >
                {i === 4 ? (
                  <Footprints />
                ) : (
                  <ChevronUp
                    style={{ transform: "rotate(" + i * 90 + "deg)" }}
                  />
                )}
              </button>
            ))}
          </div>
        </section>
      )}
      {modal && (
        <div className="veil">
          <motion.div
            role="dialog"
            aria-modal
            className="panel"
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
          >
            {help ? (
              <>
                <button
                  className="orb close"
                  aria-label="Close"
                  onClick={() => show(false)}
                >
                  <X />
                </button>
                <h2>How to play</h2>
                <p>
                  Grab all 10 cheese wedges and escape through the hole at the
                  top right.
                </p>
                <p>
                  Move with WASD, arrow keys or touch. Hold Shift or the
                  footsteps button to run. Avoid the cat’s gaze and step onto
                  teal mats to hide.
                </p>
                <p>
                  Tap the mic to teach six commands. Say a direction to move,
                  Run to speed up and Stop to stand still. Running and loud
                  sounds can alert the cat.
                </p>
                <p className="text-amber-200">
                  ★ Escape　★ Stay unseen and quiet　★ Finish in 60s
                </p>
              </>
            ) : calibrating || mic === -2 ? (
              <>
                <h2>{mic === -2 ? "Mic unavailable" : "Voice setup"}</h2>
                <p>
                  {mic === -2
                    ? "Allow microphone access on localhost or HTTPS and try again."
                    : "Allow the mic, then say each word once in a quiet room. Pause between words. Audio stays on this device."}
                </p>
                {calibrating && (
                  <h2>
                    {mic + 1}/6 · Say “{commands[mic]}”
                  </h2>
                )}
                <button className="secondary" onClick={disconnect}>
                  Use manual controls
                </button>
              </>
            ) : (
              <>
                <h2>
                  {hud.result === "won"
                    ? "Cheese secured!"
                    : hud.result
                      ? "Caught!"
                      : "Paused"}
                </h2>
                {hud.result ? (
                  <>
                    <div className="flex gap-2">
                      {[1, 2, 3].map((n) => (
                        <Star
                          key={n}
                          size={42}
                          color="#ffce42"
                          fill={hud.stars >= n ? "#ffce42" : "none"}
                        />
                      ))}
                    </div>
                    <p>
                      {hud.count}/10 collected · {hud.time}s ·{" "}
                      {hud.spotted ? "Detected" : "Undetected"}
                    </p>
                  </>
                ) : (
                  <button className="gold" onClick={() => pause(false)}>
                    <Play fill="currentColor" />
                    Resume
                  </button>
                )}
                <div className="flex gap-3">
                  <button
                    className="orb"
                    aria-label="Menu"
                    onClick={() => play(true)}
                  >
                    <House />
                  </button>
                  <button
                    className="orb"
                    aria-label="Retry"
                    onClick={() => play()}
                  >
                    <RotateCcw />
                  </button>
                  {sound}
                </div>
                {info}
              </>
            )}
          </motion.div>
        </div>
      )}
    </main>
  );
}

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
  Plus,
  Minus,
} from "lucide-react";
import Selector from "./selector";
import { stages } from "../game/stages";
import dynamic from "next/dynamic";
import type { Controls, Status } from "../game/house";
const Stage = dynamic(() => import("../game/scene"), { ssr: false });
const MapView = dynamic(() => import("../game/map"), { ssr: false });
import {
  commands,
  listen,
  type Session,
  type Command,
} from "../voice/listener";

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
  room: "Hall",
  x: 0,
  z: 7,
  mask: 0,
  count: 0,
  time: 0,
  hidden: false,
  result: "",
  alert: 0,
  stars: 0,
  spotted: false,
};
const profileKey = "hungry-mouse.voice.v1";
export default function Home() {
  const [settings, configure] = useState(false),
    [enabled, enable] = useState(false);
  const [profile, save] = useState<number[][]>(),
    [notice, notify] = useState("");
  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem(profileKey) ?? "null");
      if (
        Array.isArray(data) &&
        data.length === 6 &&
        data.every(
          (row) =>
            Array.isArray(row) &&
            row.length === 1024 &&
            row.every(Number.isFinite),
        )
      )
        save(data);
    } catch {}
  }, []);
  function forget() {
    try {
      localStorage.removeItem(profileKey);
    } catch {
      notify(
        "Browser storage is blocked. Clear site data to remove the saved profile.",
      );
      return;
    }
    save(undefined);
    enable(false);
    notify("Voice profile deleted.");
  }

  const [selecting, select] = useState(false),
    [index, pick] = useState(0);
  const level = stages[index],
    goal = level.food.length;
  const [scores, score] = useState<number[]>(() => stages.map(() => 0));
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("hm.stars") || "[]");
      score(
        stages.map((_, i) => ([1, 2, 3].includes(saved?.[i]) ? saved[i] : 0)),
      );
    } catch {}
  }, []);
  const [round, start] = useState(0),
    [paused, pause] = useState(false),
    [help, show] = useState(false),
    [muted, mute] = useState(false);
  const [hud, set] = useState(blank),
    [mic, record] = useState(-1),
    [word, say] = useState(""),
    [ready, loaded] = useState(false);
  useEffect(() => {
    if (hud.result !== "won" || hud.stars <= scores[index]) return;
    const next = scores.slice();
    next[index] = hud.stars;
    score(next);
    try {
      localStorage.setItem("hm.stars", JSON.stringify(next));
    } catch {}
  }, [hud.result, hud.stars, index, scores]);
  const [zoom, focus] = useState(11);
  const audio = useRef<AudioContext | null>(null),
    listener = useRef<Session | null>(null),
    meter = useRef<HTMLMeterElement>(null);
  const [hint, feedback] = useState(""),
    [listening, setListening] = useState(false);
  const control = useRef<Controls>({
    dir: vectors.Stop,
    run: false,
    noise: 0,
    paused: false,
  });
  const held = useRef(new Set<string>());
  const calibrating = mic >= 0 && mic < 6;
  const frozen =
    settings || paused || help || mic === -2 || calibrating || !!hud.result;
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

  function cancelVoice() {
    if (control.current.voice) {
      control.current.voice = false;
      control.current.run = false;
      control.current.dir = vectors.Stop;
    }
  }
  function stop() {
    cancelVoice();
    control.current.dir = vectors.Stop;
    control.current.run = false;
    held.current.clear();
  }
  const generation = useRef(0);
  function disconnect() {
    control.current.noise = 0;
    generation.current++;
    listener.current?.close();
    listener.current = null;
    record(-1);
    say("");
    stop();
  }
  function play(home = false, stage = index) {
    listener.current?.invalidate();
    select(false);
    pick(stage);
    focus(11);
    tone();
    stop();
    set(blank);
    pause(false);
    loaded(false);
    if (home) disconnect();
    else if (enabled && profile && mic !== 6) void connect(false);

    start((r) => (home ? 0 : r + 1));
  }
  function command(c: Command) {
    const input = control.current;
    if (input.paused) return;
    const tag = "heard:" + c;
    performance.clearMarks(tag);
    const detected = performance.mark(tag).startTime;
    say(c);
    // Repeating an active command must not restart movement. A collision
    // clears input.voice, so the same direction is valid again after a wall.
    if (input.voice && (c === "Run" ? input.run : input.dir === vectors[c]))
      return;
    if (c === "Stop" && !input.run && !input.dir.x && !input.dir.y) return;
    input.onVoiceStep = () => {
      const name = "voice:" + c;
      performance.clearMeasures(name);
      performance.measure(name, { start: detected });
    };
    if (c === "Stop") {
      stop();
      return;
    }
    input.voice = true;
    if (c === "Run") input.run = true;
    else input.dir = vectors[c];
  }
  const [takeReady, review] = useState(false);
  async function connect(training = false) {
    review(false);
    if (mic === 6) {
      enable(false);
      disconnect();
      return;
    }
    configure(false);
    stop();
    setListening(false);
    feedback("Allow microphone access, then wait for the prompt.");
    record(0);
    const id = ++generation.current;
    try {
      const release = await listen(
        (c) => {
          if (id === generation.current) command(c);
        },
        (n) => {
          if (id !== generation.current) return;
          control.current.noise = n;
          if (meter.current)
            meter.current.value = Math.min(1, Math.sqrt(n) * 7);
        },
        (i) => {
          if (id === generation.current) {
            record(i);
            setListening(true);
            if (i === 6) {
              enable(true);
              if (document.hasFocus()) pause(false);
            }
          }
        },
        (message) => {
          if (id === generation.current) {
            feedback(message);
            if (message === "Try again") say(message);
            if (message.startsWith("Audio paused")) {
              setListening(true);
              say(message);
            }
            if (message === "Listening…") say("");
          }
        },
        undefined,
        training ? undefined : profile,
        (samples) => {
          if (id !== generation.current) return;
          save(samples);
          if (training) {
            disconnect();
            enable(true);
            try {
              localStorage.setItem(profileKey, JSON.stringify(samples));
              notify("Voice saved. Press Play to use your commands.");
            } catch {
              notify(
                "Storage unavailable. Your new voice works for this session only.",
              );
            }
            configure(true);
          }
        },
        (ready) => {
          if (id === generation.current) review(ready);
        },
        () => {
          if (id === generation.current) cancelVoice();
        },
      );
      if (id === generation.current) listener.current = release;
      else release.close();
    } catch (error) {
      if (id === generation.current) {
        feedback(
          error instanceof DOMException && error.name === "NotAllowedError"
            ? "Allow the microphone in browser settings and macOS Privacy & Security, then retry."
            : error instanceof Error
              ? error.message
              : "Check the microphone and retry.",
        );
        record(-2);
      }
    }
  }
  useEffect(
    () => () => {
      generation.current++;
      listener.current?.close();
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
    listener.current?.invalidate();
    control.current.paused = frozen;
    if (frozen) stop();
  }, [frozen]);
  useEffect(() => {
    if (!round) return;
    function zoomKey(e: KeyboardEvent) {
      if (e.key === "+" || e.key === "=") focus((v) => Math.max(7, v - 2));
      if (e.key === "-") focus((v) => Math.min(25, v + 2));
    }
    window.addEventListener("keydown", zoomKey);
    function key(e: KeyboardEvent) {
      if (e.key === "Escape" && e.type === "keydown" && !e.repeat) {
        pause((p) => !p);
        return;
      }
      const name = keys[e.key] || keys[e.key.toLowerCase()];
      if (!name && e.key !== "Shift") return;
      e.preventDefault();
      if (control.current.paused) return;
      listener.current?.invalidate();
      cancelVoice();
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
      window.removeEventListener("keydown", zoomKey);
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
  const modal =
    settings || help || calibrating || mic === -2 || paused || hud.result;
  return (
    <main>
      {selecting ? (
        <Selector
          scores={scores}
          back={() => select(false)}
          choose={(i) => play(false, i)}
        />
      ) : !round ? (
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
            <button
              className="gold"
              onClick={() => {
                tone();
                select(true);
              }}
            >
              <Play fill="currentColor" />
              Play
            </button>
            <div className="menu-actions">
              <button
                className={"secondary " + (enabled ? "live" : "")}
                onClick={() => {
                  notify("");
                  configure(true);
                }}
              >
                <Mic />
                {enabled ? "Voice on" : profile ? "My voice" : "Voice setup"}
              </button>
              {info}
            </div>
          </motion.div>
        </section>
      ) : (
        <section className="game">
          <div
            className="absolute inset-0 world"
            onWheel={(e) =>
              focus((z) => Math.max(7, Math.min(25, z + Math.sign(e.deltaY))))
            }
          >
            <Stage
              level={level}
              frozen={frozen && ready}
              key={round}
              input={control.current}
              zoom={zoom}
              report={(s) => {
                loaded(true);
                set(s);
              }}
            />
          </div>
          <div className="atlas">
            <MapView level={level} hud={hud} />
            <div>{hud.room}</div>
          </div>
          <div className="zoom">
            <button
              className="orb"
              aria-label="Zoom in"
              onClick={() => focus((z) => Math.max(7, z - 2))}
            >
              <Plus />
            </button>
            <button
              className="orb"
              aria-label="Zoom out"
              onClick={() => focus((z) => Math.min(25, z + 2))}
            >
              <Minus />
            </button>
          </div>
          {!ready && <div className="loading">Sneaking in…</div>}
          <div className="hud">
            <div className="pill">
              <i className="cheese" />
              {hud.count} / {goal}
            </div>
            <div className="pill">
              <Timer />
              {hud.time}s
            </div>
            <div className="status">
              {mic === 6 ? (
                <span className="recognized">{word || "Say a direction"}</span>
              ) : (
                `${index + 1} · ${level.name}`
              )}
              {(hud.alert > 0 || hud.hidden || hud.count === goal) && (
                <div className="notice">
                  {hud.alert ? (
                    <strong>Alert {hud.alert}%</strong>
                  ) : hud.hidden ? (
                    "Hidden"
                  ) : (
                    "Green exit on map"
                  )}
                </div>
              )}
            </div>
            <button
              className={"orb " + (mic === 6 ? "live" : "")}
              aria-label={mic === 6 ? "Disable voice" : "Enable voice"}
              onClick={() => connect(!round)}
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
          {ready && !frozen && (index === 0 || hud.time < 6) && (
            <div className="stage-tip" role="status">
              {index !== 0
                ? level.tip
                : hud.count === goal
                  ? "Keep going ↑ through the gate!"
                  : hud.count > 0
                    ? "Nice! Follow the arrows ↑ to collect the rest."
                    : mic === 6
                      ? "Say “Up” to collect cheese. Say “Stop” to pause movement."
                      : "Hold ↑ or W to collect cheese. No guards or traps."}
            </div>
          )}
          <div className="pad">
            {["Up", "Right", "Down", "Left", "Run"].map((d, i) => (
              <button
                className="orb"
                key={d}
                aria-label={d}
                onPointerDown={(e) => {
                  listener.current?.invalidate();
                  cancelVoice();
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
            {settings ? (
              <>
                <button
                  className="orb close"
                  aria-label="Close"
                  onClick={() => configure(false)}
                >
                  <X />
                </button>
                <h2>My voice</h2>
                {notice && (
                  <p role="status" className="text-amber-200">
                    {notice}
                  </p>
                )}
                {profile ? (
                  <>
                    <p>
                      Six commands ready. The microphone starts when you play
                      with voice on.
                    </p>
                    <button
                      className="secondary"
                      onClick={() => {
                        enable(!enabled);
                        configure(false);
                      }}
                    >
                      {enabled ? "Turn voice off" : "Turn voice on"}
                    </button>
                  </>
                ) : (
                  <p>
                    Say Up, Down, Left, Right, Stop and Run one at a time. Wait
                    for each prompt.
                  </p>
                )}
                <p>
                  Training saves six sound patterns in this browser. No audio
                  recordings are stored.
                </p>
                <button className="secondary" onClick={() => connect(true)}>
                  <Mic />
                  {profile ? "Retrain voice" : "Start training"}
                </button>
                {profile && (
                  <button className="underline" onClick={forget}>
                    Delete voice profile
                  </button>
                )}
              </>
            ) : help ? (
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
                  Collect every glowing wedge marked on the map. Escape through
                  the gate marked on the map. Scroll or use + and − to zoom.
                </p>
                <p>
                  Move with WASD, arrow keys or touch. Hold Shift or the
                  footsteps button to run. Avoid orange sight cones, guards and
                  red spikes. Hide on leafy teal circles.
                </p>
                <p>
                  Choose Voice setup on the home screen to teach six commands.
                  Say a direction to keep moving. Say another to turn, Run to
                  sprint, or Stop to halt and clear sprint. Running and loud
                  sounds can alert the cat.
                </p>
                <p className="text-amber-200">
                  ★ Escape　★ Stay unseen and quiet　★ Finish in 3 minutes
                </p>
              </>
            ) : calibrating || mic === -2 ? (
              <>
                <h2>
                  {mic === -2
                    ? "Mic unavailable"
                    : round && profile
                      ? "Starting mic"
                      : "Voice setup"}
                </h2>
                {calibrating && listening && (
                  <h2>
                    {mic + 1}/6 · Say “{commands[mic]}”
                  </h2>
                )}
                {calibrating && (
                  <meter
                    ref={meter}
                    aria-label="Microphone level"
                    className="w-4/5 h-5"
                    min={0}
                    max={1}
                  />
                )}
                <p role="status">{hint}</p>
                {calibrating && listening && (
                  <>
                    <div className="flex flex-wrap justify-center gap-3">
                      <button
                        className="secondary disabled:opacity-60"
                        disabled={hint.startsWith("Recording now")}
                        onClick={() => listener.current?.manual()}
                      >
                        <Mic />
                        {takeReady
                          ? "Record again"
                          : hint.startsWith("Recording now")
                            ? "Recording…"
                            : "Record word"}
                      </button>
                      {takeReady && (
                        <button
                          className="secondary live"
                          onClick={() => listener.current?.confirm()}
                        >
                          {mic === 5
                            ? round
                              ? "Finish"
                              : "Save voice"
                            : "Next"}
                        </button>
                      )}
                    </div>
                  </>
                )}
                {mic === -2 && (
                  <button className="secondary" onClick={() => connect(!round)}>
                    Retry microphone
                  </button>
                )}
                <button
                  className="secondary"
                  onClick={() => {
                    if (round) enable(false);
                    disconnect();
                  }}
                >
                  {round ? "Use manual controls" : "Cancel"}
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
                      {hud.count}/{goal} collected · {hud.time}s ·{" "}
                      {hud.spotted ? "Detected" : "Undetected"}
                    </p>
                  </>
                ) : (
                  <button className="gold" onClick={() => pause(false)}>
                    <Play fill="currentColor" />
                    Resume
                  </button>
                )}
                {hud.result === "won" && index < stages.length - 1 && (
                  <button
                    className="gold"
                    onClick={() => play(false, index + 1)}
                  >
                    Next stage
                  </button>
                )}
                <button
                  className="secondary"
                  onClick={() => {
                    play(true);
                    select(true);
                  }}
                >
                  Select stage
                </button>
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

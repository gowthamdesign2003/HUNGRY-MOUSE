import test from "node:test";
import assert from "node:assert/strict";
import { initial, step, ray, advance } from "../game/kitchen.ts";
import { features, match } from "../voice/listener.ts";
const idle = { x: 0, y: 0 };
function walk(s, x, y) {
  for (let i = 0; i < 500 && !s.result; i++) {
    const dx = x - s.mouse.x,
      dy = y - s.mouse.y;
    if (Math.hypot(dx, dy) < 2) return;
    step(s, { x: dx, y: dy }, true, 0, 1 / 60);
  }
}
test("collect all cheese and escape on a continuous route", () => {
  const s = initial();
  for (let k = 0; k < 1120; k++) step(s, idle, false, 0, 1 / 60);
  for (const [x, y] of [
    [80, 166],
    [480, 166],
    [480, 303],
    [480, 166],
    [890, 166],
    [890, 460],
    [80, 460],
    [80, 166],
    [890, 166],
    [890, 138],
  ]) {
    walk(s, x, y);
  }
  assert.equal(s.picked.size, 10, JSON.stringify(s));
  assert.equal(s.result, "won", JSON.stringify(s));
  assert.equal(s.stars, 3);
});
test("cabinet collision and sight occlusion", () => {
  const s = initial();
  s.mouse = { x: 100, y: 280 };
  for (let i = 0; i < 30; i++) step(s, { x: 1, y: 0 }, false, 0, 1 / 60);
  assert.ok(s.mouse.x <= 137);
  assert.equal(ray({ x: 100, y: 280 }, 0), 50);
});
test("contact loses, mat protects, loud noise raises alert", () => {
  const s = initial();
  s.mouse = { x: 265, y: 411 };
  step(s, idle, false, 0.4, 0.02);
  assert.ok(s.hidden);
  assert.equal(s.alert, 0);
  s.mouse.x = 360;
  step(s, idle, false, 0.4, 0.02);
  assert.ok(s.alert > 0);
  s.mouse = { ...s.cat };
  step(s, idle, false, 0, 0.02);
  assert.equal(s.result, "caught");
});
test("locked exit and score bonuses", () => {
  const s = initial();
  s.mouse = { x: 890, y: 140 };
  step(s, idle, false, 0, 0.01);
  assert.equal(s.result, "");
  s.spotted = true;
  s.elapsed = 65;
  s.picked = new Set(Array.from({ length: 10 }, (_, i) => i));
  step(s, idle, false, 0, 0.01);
  assert.equal(s.stars, 1);
});
test("local template recognition rejects ambiguous words", () => {
  const samples = Array.from({ length: 6 }, (_, i) =>
    features([Array.from({ length: 32 }, (_, j) => Number(i === j))]),
  );
  assert.equal(match(samples[3], samples), "Right");
  assert.equal(match(Array(1024).fill(0), samples), undefined);
});
test("sustained line of sight causes failure and freezes the round", () => {
  const s = initial();
  s.mouse = { x: 635, y: 451 };
  for (let i = 0; i < 60; i++) step(s, idle, false, 0, 1 / 60);
  assert.equal(s.result, "caught");
  const end = s.elapsed;
  step(s, idle, false, 0, 0.05);
  assert.equal(s.elapsed, end);
});
test("spoken directions stop after a short step at different frame rates", () => {
  for (const fps of [20, 30, 60, 120]) {
    const s = initial();
    for (const x of [1, -1]) {
      const input = {
        dir: { x, y: 0 },
        voice: { remaining: null, sprint: false },
        noise: 0,
        paused: false,
        run: false,
      };
      for (let i = 0; i < fps; i++) advance(s, input, 1 / fps);
      assert.ok(Math.abs(s.mouse.x - (x === 1 ? 134 : 80)) < 0.001);
      assert.equal(input.voice, undefined);
      assert.deepEqual(input.dir, idle);
    }
  }
});
test("one Up collects the starting wedge and rests beside it", () => {
  const s = initial();
  const input = {
    dir: { x: 0, y: -1 },
    voice: { remaining: null, sprint: false },
    noise: 0,
    paused: false,
    run: false,
  };
  for (let i = 0; i < 120; i++) advance(s, input, 1 / 60);
  assert.equal(s.picked.size, 1);
  assert.equal(s.mouse.y, 331);
  assert.deepEqual(input.dir, idle);
});
test("a sprint is bounded and cabinet collisions end voice steps", () => {
  const s = initial();
  const input = {
    dir: { x: 1, y: 0 },
    voice: { remaining: null, sprint: true },
    noise: 0,
    paused: false,
    run: false,
  };
  for (let i = 0; i < 90; i++) advance(s, input, 1 / 60);
  assert.ok(Math.abs(s.mouse.x - 242) < 0.001);
  assert.deepEqual(input.dir, idle);
  s.mouse = { x: 132, y: 300 };
  input.dir = { x: 1, y: 0 };
  input.voice = { remaining: null, sprint: true };
  for (let i = 0; i < 10; i++) advance(s, input, 1 / 60);
  assert.ok(s.mouse.x <= 137);
  assert.deepEqual(input.dir, idle);
});

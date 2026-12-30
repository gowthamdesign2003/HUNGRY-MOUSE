import { stages } from "../game/stages.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { createHouse, ready, sight } from "../game/house.ts";
import { features, match, prefixMatch } from "../voice/listener.ts";
await ready();
const controls = () => ({
  dir: { x: 0, y: 0 },
  noise: 0,
  run: false,
  paused: false,
});
test("voice continues past cheese until stopped", () => {
  const h = createHouse(),
    c = controls();
  c.dir.y = -1;
  c.voice = true;
  for (let i = 0; i < 60; i++) h.tick(c, 1 / 60);
  assert.equal(h.s.count, 1);
  assert.ok(h.s.z < 4);
  c.dir = { x: 0, y: 0 };
  const stopped = h.s.z;
  for (let i = 0; i < 20; i++) h.tick(c, 1 / 60);
  assert.equal(h.s.z, stopped);
  h.dispose();
});
test("Rapier wall collision, sight clipping and pause", () => {
  const h = createHouse(),
    c = controls();
  c.dir.x = 1;
  for (let i = 0; i < 120; i++) h.tick(c, 1 / 60);
  assert.ok(h.s.x > 2.9 && h.s.x < 3.15);
  assert.ok(sight([0, 0], Math.PI / 2, 6) < 3.5);
  c.paused = true;
  const old = { ...h.s };
  h.tick(c, 1);
  assert.deepEqual(h.s, old);
  h.dispose();
});
test("templates reject ambiguous sounds", () => {
  const samples = Array.from({ length: 6 }, (_, i) =>
    features([Array.from({ length: 32 }, (_, j) => Number(i === j))]),
  );
  assert.equal(match(samples[3], samples), "Right");
  assert.equal(match(Array(1024).fill(0), samples), undefined);
});
test("tutorial finishes by holding Up without any hazards", () => {
  const h = createHouse(stages[0]),
    c = controls();
  assert.equal(h.enemies.length + stages[0].traps.length, 0);
  c.dir.y = -1;
  for (let i = 0; i < 480; i++) h.tick(c, 1 / 60);
  assert.equal(h.s.result, "won");
  assert.equal(h.s.stars, 3);
  assert.equal(h.s.count, 3);
  h.dispose();
});
for (const stage of stages.slice(9))
  test("escape route through " + stage.name, () => {
    const h = createHouse(stage),
      c = controls(),
      rooms = new Set();
    // Let the hall patrol pass before leaving the entrance.
    for (let i = 0; i < 1494; i++) h.tick(c, 1 / 60);
    const path = [
      [0, 4.8],
      [0, 5],
      [-5, 5],
      [-6, 2.8],
      [-6, 7.48],
      [-12.7, 7.48],
      [-5, 7.48],
      [-5, 5],
      [0, 5],
      [5, 5],
      [7, 7.9],
      [10, 7.9],
      [7, 7.8],
      [6, 5],
      [0, 5],
      [0, -5],
      [-6, -5],
      [-6, -7.5],
      [-6, -1.4],
      [-12.8, -1.55],
      [-6, -1.4],
      [-5, -5],
      [0, -5],
      [6, -5],
      [6, -2],
      [13.4, -2],
      [13.35, -6.35],
      [13.3, -7.6],
      [5, -7.6],
      [5, -5],
      [0, -5],
      [0, -11],
      [0, -15.6],
      [-8, -15.6],
      [-8, -14],
      [-8, -15.6],
      [8, -15.6],
      [8, -14],
      [8, -15.6],
      [0, -15.6],
      [0, -17],
    ];
    for (const [x, z] of path) {
      for (let i = 0; i < 300 && !h.s.result; i++) {
        const dx = x - h.s.x,
          dz = z - h.s.z,
          d = Math.hypot(dx, dz);
        if (d < 0.065) break;
        c.dir = { x: dx / d, y: dz / d };
        h.tick(c, 1 / 60);
        rooms.add(h.s.room);
      }
      if (h.s.result === "won") break;
      assert.ok(
        Math.hypot(h.s.x - x, h.s.z - z) < 0.08,
        JSON.stringify({ target: [x, z], ...h.s }),
      );
    }
    assert.equal(h.s.result, "won");
    assert.equal(rooms.size, 7);
    assert.equal(h.s.count, stage.food.length);
    assert.ok(h.s.stars >= 2);
    h.dispose();
  });
test("a hiding spot clears alert and protects against noise", () => {
  const h = createHouse(),
    c = controls();
  c.dir.x = 1;
  for (let i = 0; i < 38; i++) h.tick(c, 1 / 60);
  c.dir = { x: 0, y: -1 };
  for (let i = 0; i < 90; i++) h.tick(c, 1 / 60);
  assert.equal(h.s.hidden, true);
  c.noise = 0.4;
  c.dir = { x: 0, y: 0 };
  for (let i = 0; i < 500; i++) h.tick(c, 1 / 60);
  assert.equal(h.s.alert, 0);
  assert.equal(h.s.result, "");
  h.dispose();
});
test("noise alerts a guard outside the vision cone", () => {
  const h = createHouse(),
    c = controls();
  h.enemies[3].p = [0, 3.9];
  h.enemies[3].index = 0;
  c.noise = 0.35;
  h.tick(c, 0.03);
  assert.ok(h.s.alert > 0);
  assert.ok(h.s.spotted);
  h.dispose();
});
test("trap and contact both end a round", () => {
  for (const trap of [true, false]) {
    const h = createHouse(),
      c = controls();
    if (!trap) h.enemies[3].p = [0, 7];
    else {
      c.dir = { x: 2 / Math.sqrt(104), y: -10 / Math.sqrt(104) };
    }
    for (let i = 0; i < 200; i++) h.tick(c, 1 / 60);
    assert.equal(h.s.result, trap ? "trap" : "caught");
    h.dispose();
  }
});
test("locked gate and independent star bonuses", () => {
  for (const [spotted, seconds, stars] of [
    [false, 80, 3],
    [true, 80, 2],
    [false, 181, 2],
    [true, 181, 1],
  ]) {
    const h = createHouse(),
      c = controls();
    h.s.x = 0;
    h.s.z = -17;
    h.tick(c, 1 / 60);
    assert.equal(h.s.result, "");
    h.s.count = 10;
    h.s.mask = 1023;
    h.s.spotted = spotted;
    h.tick(c, seconds);
    assert.equal(h.s.stars, stars);
    h.dispose();
  }
});
test("continuous voice movement stops at walls", () => {
  for (const fps of [20, 60, 120]) {
    const h = createHouse(),
      c = controls();
    c.dir.x = 1;
    c.voice = true;
    for (let i = 0; i < fps; i++) h.tick(c, 1 / fps);
    assert.ok(Math.abs(h.s.x - (3.5 - 0.16 - 0.4 - 0.015)) < 0.01);
    assert.equal(c.voice, false);
    h.dispose();
  }
});
test("partial speech needs a distinctive prefix before early movement", () => {
  const frames = Array.from({ length: 6 }, (_, i) =>
    Array.from({ length: 32 }, (_, b) => Number(i === b)),
  );
  const templates = frames.map((v) => features([v]));
  for (const i of [0, 1, 2, 3, 4, 5]) {
    const prefix = Array(12).fill(frames[i]);
    assert.equal(
      prefixMatch(prefix, templates),
      ["Up", "Down", "Left", "Right", "Stop", "Run"][i],
    );
    assert.equal(prefixMatch(prefix, Array(6).fill(templates[i])), undefined);
  }
});

const paths = [
  [8, 5, 2],
  [8, 7, 4, 1],
  [8, 9, 6, 5, 2],
  [8, 5, 4, 1, 2],
  [8, 7, 4, 5, 6, 3],
  [8, 9, 6, 5, 4, 1, 2],
  [8, 7, 4, 1, 2, 5, 6, 3],
  [8, 9, 6, 3, 2, 1, 4, 7, 4, 1, 2],
  [8, 7, 4, 1, 4, 5, 6, 9, 6, 3, 2],
];
for (const [index, level] of stages.slice(0, 9).entries()) {
  test("complete " + level.name + " on its own floor plan", () => {
    const h = createHouse(level),
      c = controls();
    const wait = [0, 0, 0, 0, 90, 0, 72, 18, 180][index];
    for (let i = 0; i < wait; i++) h.tick(c, 1 / 60);
    const path = paths[index].map((id) => level.rooms.find((r) => r.id === id));
    path.push({ x: level.exit[0], z: level.exit[1] });
    for (const { x, z } of path) {
      for (let j = 0; j < 180 && !h.s.result; j++) {
        const dx = x - h.s.x,
          dz = z - h.s.z,
          d = Math.hypot(dx, dz);
        if (d < 0.065) break;
        c.dir = { x: dx / d, y: dz / d };
        h.tick(c, 1 / 60);
      }
    }
    assert.equal(h.s.result, "won");
    assert.equal(h.s.count, level.food.length);
    h.dispose();
  });
}
test("all ten wall plans are distinct", () =>
  assert.equal(
    new Set(stages.map((level) => JSON.stringify(level.walls))).size,
    10,
  ));
test("new locations leave space for the gate, traps, cover and patrols", () => {
  for (const l of stages.slice(0, 9)) {
    for (const [points, r] of [
      [[l.spawn], 0.75],
      [l.traps, 0.6],
      [l.routes.flatMap((route) => route.slice(2)), 0.46],
      [l.hides, 1],
      [[l.exit], 1.4],
    ]) {
      for (const [x, z] of points)
        for (const [kind, a, b, w, d] of l.fixtures)
          assert.ok(
            Math.abs(x - a) >= w / 2 + r || Math.abs(z - b) >= d / 2 + r,
            l.name + " " + kind,
          );
    }
  }
});

export const kitchen = {
  chapter: 1,
  stage: 1,
  name: "Midnight Kitchen",
  walls: [
    [150, 207, 386, 370],
    [574, 207, 810, 370],
  ],
  cheese: [
    [80, 164],
    [290, 166],
    [480, 166],
    [710, 166],
    [890, 175],
    [887, 335],
    [775, 462],
    [480, 303],
    [363, 458],
    [84, 331],
  ],
  hides: [
    [265, 411],
    [693, 411],
  ],
  exit: [888, 118],
  route: [
    [480, 451],
    [868, 451],
    [868, 166],
    [480, 166],
    [480, 451],
    [91, 451],
    [91, 166],
    [480, 166],
  ],
};
export type Point = { x: number; y: number };
export const distance = (p: Point, [x, y]: number[]) =>
  Math.hypot(p.x - x, p.y - y);
export function ray(p: Point, a: number) {
  let length = 184;
  const dx = Math.cos(a) || 1e-9,
    dy = Math.sin(a) || 1e-9;
  for (const [l, t, r, b] of kitchen.walls) {
    const x = (l - p.x) / dx,
      X = (r - p.x) / dx,
      y = (t - p.y) / dy,
      Y = (b - p.y) / dy;
    const enter = Math.max(Math.min(x, X), Math.min(y, Y), 0);
    if (enter <= Math.min(Math.max(x, X), Math.max(y, Y)))
      length = Math.min(length, enter);
  }
  return length;
}
export const initial = () => ({
  mouse: { x: 80, y: 460 },
  cat: { x: 480, y: 451 },
  target: 1,
  angle: 0,
  elapsed: 0,
  alert: 0,
  hidden: false,
  spotted: false,
  picked: new Set<number>(),
  result: "" as "" | "won" | "caught",
  stars: 0,
});
export type Round = ReturnType<typeof initial>;
export function step(
  s: Round,
  input: Point,
  run: boolean,
  noise: number,
  dt: number,
) {
  if (s.result) return;
  s.elapsed += dt;
  const m = s.mouse,
    c = s.cat;
  const speed =
    ((run ? 222 : 138) * dt) / Math.max(1, Math.hypot(input.x, input.y));
  const blocked = () =>
    kitchen.walls.some(
      ([l, t, r, b]) =>
        m.x > l - 13 && m.x < r + 13 && m.y > t - 12 && m.y < b + 12,
    );
  const old = { ...m };
  m.x = Math.min(938, Math.max(22, m.x + input.x * speed));
  if (blocked()) m.x = old.x;
  m.y = Math.min(518, Math.max(136, m.y + input.y * speed));
  if (blocked()) m.y = old.y;
  s.hidden = kitchen.hides.some((h) => distance(m, h) < 35);
  kitchen.cheese.forEach((p, i) => {
    if (distance(m, p) < 30) s.picked.add(i);
  });
  const dest = kitchen.route[s.target],
    d = distance(c, dest);
  s.angle = Math.atan2(dest[1] - c.y, dest[0] - c.x);
  const travel = Math.min(d, dt * 77);
  c.x += travel * Math.cos(s.angle);
  c.y += travel * Math.sin(s.angle);
  if (d <= travel) s.target = (s.target + 1) % kitchen.route.length;
  const a = Math.atan2(m.y - c.y, m.x - c.x),
    gap = distance(c, [m.x, m.y]);
  const seen = gap < ray(c, a) && Math.cos(a - s.angle) > Math.cos(0.57);
  const heard =
    (noise > 0.19 && gap < 260) ||
    (run && (m.x !== old.x || m.y !== old.y) && gap < 105);
  const danger = !s.hidden && (seen || heard);
  if (danger) s.spotted = true;
  s.alert = s.hidden
    ? 0
    : Math.min(
        1,
        Math.max(0, s.alert + dt * (danger ? (seen ? 1.1 : 0.65) : -0.85)),
      );
  if (!s.hidden && (gap < 35 || s.alert >= 1)) s.result = "caught";
  else if (
    s.picked.size === kitchen.cheese.length &&
    distance(m, kitchen.exit) < 47
  ) {
    s.result = "won";
    s.stars = 1 + Number(!s.spotted) + Number(s.elapsed <= 60);
  }
}

// Voice movement has a distance budget so recognition latency never determines
// where the mouse stops. A fresh command replaces any unfinished step.
export type VoiceMove = { remaining: number | null; sprint: boolean };
export type Controls = {
  paused: boolean;
  dir: Point;
  run: boolean;
  noise: number;
  voice?: VoiceMove;
};
export function advance(s: Round, input: Controls, dt: number) {
  if (input.paused || s.result) return;
  const move = input.voice;
  if (!move) {
    step(s, input.dir, input.run, input.noise, dt);
    return;
  }
  const { x, y } = input.dir;
  if (move.remaining === null) {
    // Extend a short step only for an uncollected wedge in the same lane.
    let nearest = Infinity;
    kitchen.cheese.forEach(([cx, cy], i) => {
      const dx = cx - s.mouse.x,
        dy = cy - s.mouse.y;
      const ahead = dx * x + dy * y;
      const across = Math.abs(dx * y - dy * x);
      if (!s.picked.has(i) && ahead > 0 && across <= 28)
        nearest = Math.min(nearest, ahead);
    });
    move.remaining =
      nearest <= (move.sprint ? 162 : 136) ? nearest : move.sprint ? 162 : 54;
  }
  const before = { ...s.mouse };
  const stride = (move.sprint ? 222 : 138) * dt;
  const scale = Math.min(1, move.remaining / stride);
  step(s, { x: x * scale, y: y * scale }, move.sprint, input.noise, dt);
  const traveled = Math.hypot(s.mouse.x - before.x, s.mouse.y - before.y);
  move.remaining -= traveled;
  if (move.remaining < 0.001 || traveled < 0.001) {
    input.voice = undefined;
    input.dir = { x: 0, y: 0 };
    input.run = false;
  }
}

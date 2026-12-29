import R from "@dimforge/rapier3d-compat";
export type Pair = [number, number];
export type Rect = [number, number, number, number];
export type Controls = {
  dir: { x: number; y: number };
  noise: number;
  paused: boolean;
  run: boolean;
  voice?: { remaining: number | null; sprint: boolean };
};
export type Status = {
  count: number;
  time: number;
  stars: number;
  hidden: boolean;
  alert: number;
  spotted: boolean;
  result: "" | "won" | "caught" | "trap";
  room: string;
  x: number;
  z: number;
  mask: number;
};
export const walls: Rect[] = [
  [0, 10, 30, 0.35],
  [0, -18, 30, 0.35],
  [-15, -4, 0.35, 28],
  [15, -4, 0.35, 28],
  [-8.35, -10, 13.3, 0.36],
  [8.35, -10, 13.3, 0.36],
  [-9.25, 0, 11.5, 0.3],
  [9.25, 0, 11.5, 0.3],
  ...[-3.5, 3.5].flatMap(
    (x) =>
      [
        [x, -8.25, 0.32, 3.5],
        [x, 0, 0.32, 7],
        [x, 8.25, 0.32, 3.5],
      ] as Rect[],
  ),
];
export const fixtures: [string, ...Rect][] = [
  ["sofa", -10, -8.45, 5.6, 1.9],
  ["coffee", -10, -5, 3.5, 1.55],
  ["shelf", -14, -4.6, 1.25, 4],
  ["bed", -10, 3, 4.6, 5],
  ["lamp", -13.3, 1.65, 1.35, 1.35],
  ["dresser", -6.3, 8.9, 3.9, 1.35],
  ["stove", 8, -8.9, 4.2, 1.65],
  ["sink", 12.2, -8.9, 4, 1.65],
  ["island", 10, -4.8, 3.9, 1.8],
  ["bath", 11.5, 2, 5, 2.35],
  ["sink", 6, 1.2, 3.35, 1.55],
  ["toilet", 13.5, 7.5, 1.65, 2.3],
  ["tree", -11, -14, 1.75, 1.75],
  ["tree", 11, -14, 1.75, 1.75],
  ["bush", -5, -16.8, 4, 1.4],
  ["bush", 5, -16.8, 4, 1.4],
  ["plant", -2.58, 8.8, 1, 1],
  ["plant", 2.58, 8.8, 1, 1],
  ["table", -2.6, 0, 1.15, 3.7],
  ["plant", 2.57, -8.7, 1, 1],
];
export const blocks: Rect[] = [
  ...walls,
  ...fixtures.map(([, x, z, w, d]): Rect => [x, z, w, d]),
];
export const food: Pair[] = [
  [0, 4.8],
  [-6, -7.5],
  [-12.8, -1.55],
  [-6, 2.8],
  [-12.7, 7.8],
  [6, -2],
  [13.35, -6.35],
  [10, 7.9],
  [-8, -14],
  [8, -14],
];
export const hides: Pair[] = [
  [-5, -1.5],
  [13, -1.5],
  [-5, 7.4],
  [5, 8],
  [2.3, 1.5],
  [-2.3, -8],
  [-6, -11.7],
  [6, -11.7],
];
export const traps: Pair[] = [
  [-8, -2.45],
  [7, -6.85],
  [-10, 8.3],
  [9, 4.5],
  [2, -3],
  [-3, -14],
];
export const exit: Pair = [0, -17];
export const spawn: Pair = [0, 7];
export const roomAt = ([x, z]: Pair) =>
  z < -10
    ? z < -15.75 && Math.abs(x) < 1.65
      ? "Exit"
      : "Garden"
    : Math.abs(x) < 3.5
      ? "Hall"
      : x < 0
        ? z < 0
          ? "Living room"
          : "Bedroom"
        : z < 0
          ? "Kitchen"
          : "Washroom";
export const dist = ([x, z]: Pair, [a, b]: Pair) => Math.hypot(x - a, z - b);
export function sight([x, z]: Pair, angle: number, range: number) {
  const dx = Math.sin(angle) || 1e-8,
    dz = Math.cos(angle) || 1e-8;
  for (const [a, b, w, d] of blocks) {
    const u = (a - x) / dx,
      v = (b - z) / dz,
      du = w / 2 / Math.abs(dx),
      dv = d / 2 / Math.abs(dz);
    const near = Math.max(0, u - du, v - dv);
    if (near < range && near <= Math.min(u + du, v + dv)) range = near;
  }
  return range;
}
function patrol(kind: "cat" | "dog" | "human", speed: number, ...path: Pair[]) {
  return {
    kind,
    path,
    speed,
    p: [...path[0]] as Pair,
    index: 1,
    angle: 0,
    range: kind === "human" ? 4.6 : 3.65,
    warning: false,
  };
}
export const guards = () => [
  patrol(
    "cat",
    1.45,
    [-12, -6.8],
    [-6.8, -6.8],
    [-6.8, -3.35],
    [-12.35, -3.35],
    [-12.35, -6.8],
  ),
  patrol(
    "cat",
    1.45,
    [12.9, -2.6],
    [7, -2.6],
    [7, -5.8],
    [13, -5.8],
    [13, -2.6],
  ),
  patrol("dog", 1.65, [-13, 6.45], [-5.5, 6.45]),
  patrol("human", 1.25, [0, -7.5], [0, 1.9]),
  patrol("human", 1.15, [11.8, 5.8], [5.6, 5.8]),
  patrol("dog", 1.9, [-9, -12.8], [9, -12.8]),
];
let init: Promise<void> | undefined;
export function ready() {
  return (init ??= R.init());
}
export function createHouse() {
  const world = new R.World({ x: 0, y: 0, z: 0 });
  for (const [x, z, w, d] of blocks)
    world.createCollider(
      R.ColliderDesc.cuboid(w / 2, 1, d / 2).setTranslation(x, 1, z),
    );
  const body = world.createRigidBody(
    R.RigidBodyDesc.kinematicPositionBased().setTranslation(
      spawn[0],
      0.45,
      spawn[1],
    ),
  );
  const collider = world.createCollider(R.ColliderDesc.ball(0.4), body);
  const mover = world.createCharacterController(0.015);
  world.step();
  const enemies = guards();
  const s: Status = {
    x: 0,
    z: 7,
    room: "Hall",
    mask: 0,
    count: 0,
    time: 0,
    stars: 0,
    hidden: false,
    alert: 0,
    spotted: false,
    result: "",
  };
  let elapsed = 0,
    alert = 0;
  function tick(c: Controls, dt: number) {
    if (c.paused || s.result || dt <= 0) return;
    elapsed += dt;
    s.time = Math.floor(elapsed);
    const { x, y: z } = c.dir,
      move = c.voice,
      run = move?.sprint ?? c.run;
    if (move && move.remaining === null) {
      let nearest = Infinity;
      food.forEach(([a, b], i) => {
        const dx = a - s.x,
          dz = b - s.z,
          along = dx * x + dz * z;
        if (
          !(s.mask & (1 << i)) &&
          along > 0 &&
          Math.abs(dx * z - dz * x) < 0.72
        )
          nearest = Math.min(nearest, along);
      });
      move.remaining =
        nearest <= (run ? 3.8 : 2.45) ? nearest : run ? 3.6 : 1.2;
    }
    const travel =
      Math.min(move?.remaining ?? Infinity, dt * (run ? 6 : 3.65)) /
      Math.max(1, Math.hypot(x, z));
    if (x || z) {
      mover.computeColliderMovement(collider, {
        x: x * travel,
        y: 0,
        z: z * travel,
      });
      const delta = mover.computedMovement();
      s.x += delta.x;
      s.z += delta.z;
      body.setNextKinematicTranslation({ x: s.x, y: 0.45, z: s.z });
      world.step();
      if (move) {
        move.remaining = (move.remaining ?? 0) - Math.hypot(delta.x, delta.z);
        if (move.remaining < 0.001 || Math.hypot(delta.x, delta.z) < 0.0001) {
          c.voice = undefined;
          c.dir = { x: 0, y: 0 };
          c.run = false;
        }
      }
    }
    const p: Pair = [s.x, s.z];
    s.room = roomAt(p);
    s.hidden = hides.some((h) => dist(p, h) < 0.94);
    food.forEach((f, i) => {
      if (!(s.mask & (1 << i)) && dist(p, f) < 0.79) {
        s.mask |= 1 << i;
        s.count++;
      }
    });
    let danger = 0;
    for (const e of enemies) {
      const next = e.path[e.index],
        gap = dist(next, e.p);
      e.angle = Math.atan2(next[0] - e.p[0], next[1] - e.p[1]);
      const stride = Math.min(gap, dt * e.speed);
      e.p[0] += Math.sin(e.angle) * stride;
      e.p[1] += Math.cos(e.angle) * stride;
      if (gap <= stride) e.index = (e.index + 1) % e.path.length;
      const d = dist(p, e.p),
        a = Math.atan2(s.x - e.p[0], s.z - e.p[1]);
      const visible =
        d < sight(e.p, a, e.range) && Math.cos(a - e.angle) > Math.cos(0.55);
      const heard =
        d < (e.kind === "dog" ? 5 : 4) &&
        (c.noise > 0.19 || (run && (x || z) && d < 2.1));
      e.warning = !s.hidden && !!(visible || heard);
      if (e.warning) danger = Math.max(danger, visible ? 0.94 : 0.52);
      if (!s.hidden && d < 0.86) s.result = "caught";
    }
    if (danger) s.spotted = true;
    alert = s.hidden
      ? 0
      : Math.max(0, Math.min(1, alert + dt * (danger || -0.78)));
    s.alert = Math.round(alert * 100);
    if (alert >= 1) s.result = "caught";
    if (traps.some((t) => dist(p, t) < 0.66)) s.result = "trap";
    if (!s.result && s.count === food.length && dist(p, exit) < 1.18) {
      s.result = "won";
      s.stars = 1 + Number(!s.spotted) + Number(elapsed <= 180);
    }
  }
  return { s, enemies, tick, dispose: () => world.free() };
}

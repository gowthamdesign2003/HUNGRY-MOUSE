import type { Pair, Rect } from "./house";
const walls: Rect[] = [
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
const fixtures: [string, ...Rect][] = [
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
const blocks: Rect[] = [
  ...walls,
  ...fixtures.map(([, x, z, w, d]): Rect => [x, z, w, d]),
];
const hides: Pair[] = [
  [-5, -1.5],
  [13, -1.5],
  [-5, 7.4],
  [5, 8],
  [2.3, 1.5],
  [-2.3, -8],
  [-6, -11.7],
  [6, -11.7],
];
const exit: Pair = [0, -17];
const spawn: Pair = [0, 7];
const roomAt = ([x, z]: Pair): string =>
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
export const manor = { walls, fixtures, hides, blocks, exit, spawn, roomAt };

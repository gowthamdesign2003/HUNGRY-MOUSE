import type { Pair } from "./house";

const wedges: Pair[] = [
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
const spikes: Pair[] = [
  [-8, -2.45],
  [7, -6.85],
  [-10, 8.3],
  [9, 4.5],
  [2, -3],
  [-3, -14],
];

function stage(
  name: string,
  tip: string,
  pickups: number[],
  guards: number[] = [],
  hazards: number[] = [],
) {
  return {
    name,
    tip,
    food: pickups.map((i) => wedges[i]),
    guards,
    traps: hazards.map((i) => spikes[i]),
  };
}
export const stages = [
  {
    ...stage("First Steps", "Go straight up. No enemies or traps.", []),
    food: [
      [0, 4.8],
      [0, -2],
      [0, -9],
    ] as Pair[],
  },
  stage(
    "Bedroom Break",
    "Turn left into the bedroom. Follow the yellow dots.",
    [0, 3, 4],
  ),
  stage(
    "Garden Picnic",
    "Find both garden wedges. Avoid the red spikes.",
    [0, 8, 9],
    [],
    [5],
  ),
  stage(
    "Sleepy Cat",
    "Slip past the kitchen cat. Avoid its orange cone.",
    [0, 5, 6, 9],
    [1],
  ),
  stage(
    "Sofa Sneak",
    "Use the leafy teal circles to hide from the cats.",
    [0, 1, 2, 5, 6],
    [0, 1],
    [0],
  ),
  stage(
    "Watchdog",
    "Walk quietly past the bedroom dog.",
    [0, 3, 4, 5, 6, 9],
    [1, 2],
    [1, 2],
  ),
  stage(
    "Bath Time",
    "Dodge the washroom patrol and floor spikes.",
    [0, 1, 2, 3, 4, 7, 8],
    [0, 2, 4],
    [0, 2, 3],
  ),
  stage(
    "Night Shift",
    "Four guards patrol the side rooms.",
    [0, 1, 2, 3, 4, 5, 6, 7],
    [0, 1, 2, 4],
    [0, 1, 2, 3],
  ),
  stage(
    "Gate Keeper",
    "Save a safe path past the garden dog.",
    [0, 1, 2, 3, 5, 6, 7, 8, 9],
    [0, 1, 2, 4, 5],
    [0, 1, 2, 3, 5],
  ),
  stage(
    "Midnight House",
    "Explore every room. All six guards are on duty.",
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    [0, 1, 2, 3, 4, 5],
    [0, 1, 2, 3, 4, 5],
  ),
];
export type Level = (typeof stages)[number];

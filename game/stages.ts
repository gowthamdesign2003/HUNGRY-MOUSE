import type { Pair, Rect } from "./house";
import { manor } from "./manor";

type Fixture = [string, ...Rect];
type Room = { id: number; x: number; z: number; label: string; floor: string };
type Patrol = ["cat" | "dog" | "human", number, ...Pair[]];
export type Level = typeof manor & {
  name: string;
  tip: string;
  food: Pair[];
  traps: Pair[];
  rooms: Room[];
  routes: Patrol[];
  theme: string;
  paint: string;
  trim: string;
  ground: string;
  sun: string;
};
// Numbers describe a floor plan on a 3×3 grid, north to south.
// Each link is a doorway. Adjoining rooms without a link share a solid wall.
function place(
  name: string,
  tip: string,
  theme: string,
  colors: string[],
  plan: [number, string, string, string, string][],
  links: number[],
  pickups: number[],
  danger: [number, Patrol[0], boolean?][],
  hazards: [number, number, number][],
  open: number[] = [],
): Level {
  const [paint, trim, ground, sun] = colors;
  const rooms = plan.map(([id, label, floor]) => ({
    id,
    label,
    floor,
    x: (((id - 1) % 3) - 1) * 8,
    z: Math.floor((id - 1) / 3) * 8 - 11,
  }));
  const room = (id: number) => rooms.find((r) => r.id === id)!;
  const point = (id: number, dx = 0, dz = 0): Pair => [
    room(id).x + dx,
    room(id).z + dz,
  ];
  const walls: Rect[] = [],
    fixtures: Fixture[] = [],
    hides: Pair[] = [];
  const sizes: Record<string, Pair> = {
    plant: [1, 1],
    tree: [1.6, 1.6],
    lamp: [1.25, 1.25],
    shelf: [1.2, 3.35],
    stove: [3, 1.6],
    sink: [2.65, 1.45],
    island: [3, 1.7],
    coffee: [2.35, 1.6],
    dresser: [3, 1.5],
    bath: [3.35, 2.3],
    cot: [2.3, 3.3],
    couch: [3.4, 1.65],
    pine: [1.55, 0.93],
    flower: [2.6, 1.55],
    fountain: [2.4, 2.4],
    cake: [2.4, 2],
    oven: [2.8, 2],
    globe: [1.8, 1.8],
    crates: [2.45, 2],
    boat: [3.3, 1.7],
    barrel: [1.4, 1.4],
    statue: [1.65, 1.65],
    gem: [1.65, 1.65],
    tower: [1.8, 1.8],
    throne: [2.2, 2],
    books: [2.8, 1.6],
    pool: [2.8, 2.55],
  };
  for (const [id, , , a, b] of plan) {
    const { x, z } = room(id);
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const other = rooms.find((r) => r.x === x + 8 * dx && r.z === z + 8 * dz);
      if (other && other.id < id) continue;
      const key = id * 10 + (other?.id ?? 0);
      if (open.includes(key)) continue;
      const cuts = links.includes(key) ? [-2.77, 2.77] : [0];
      for (const offset of cuts) {
        const length = offset ? 2.46 : 8;
        walls.push([
          x + dx * 4 + (dx ? 0 : offset),
          z + dz * 4 + (dz ? 0 : offset),
          dx ? 0.29 : length,
          dz ? 0.29 : length,
        ]);
      }
    }
    for (const [j, kind] of [a, b].entries()) {
      if (!kind) continue;
      const [w, d] = sizes[kind],
        sign = j ? 1 : -1;
      fixtures.push([
        kind,
        x + sign * (3.67 - w / 2),
        z + sign * (3.66 - d / 2),
        w,
        d,
      ]);
    }
    if (danger.length && id !== 8) hides.push([x - 2.48, z + 2.52]);
  }
  const last = theme === "museum" ? 2 : plan.at(-1)![0],
    exit = point(
      last,
      theme === "cottage" ? 0 : theme === "spa" ? 1.28 : 0.83,
      -3.18,
    );
  const routes: Patrol[] = danger.map(([id, kind, vertical], i) => {
    // Shorten the south end of the central aisle near display furniture.
    const endpoints: Pair[] = vertical
      ? [
          point(id, 1.1, id === 2 ? 0.76 : 1.85),
          point(id, 1.1, id === 2 ? -2.48 : -1.85),
        ]
      : [point(id, 1.85, -1.1), point(id, -1.85, -1.1)];
    return [kind, 1.1 + i * 0.16, ...endpoints];
  });
  return {
    name,
    tip,
    theme,
    paint,
    trim,
    ground,
    sun,
    rooms,
    walls,
    fixtures,
    hides,
    spawn: [0, theme === "bakery" || theme === "harbor" ? 6.2 : 7],
    exit,
    routes,
    blocks: [...walls, ...fixtures.map(([, x, z, w, d]): Rect => [x, z, w, d])],
    traps: hazards.map(([i, x, z]) => point(i, x, z)),
    food: pickups.map((i) => point(i)),
    roomAt: ([x, z]) =>
      Math.hypot(x - exit[0], z - exit[1]) < 1.2
        ? "Exit"
        : (rooms.find((r) => Math.abs(r.x - x) <= 4 && Math.abs(r.z - z) <= 4)
            ?.label ?? name),
  };
}
export const stages: Level[] = [
  place(
    "First Steps",
    "Follow the arrows through the cottage.",
    "cottage",
    ["#2e9188", "#ffdb84", "#608d57", "#ffe6af"],
    [
      [8, "Tea room", "honey", "couch", "coffee"],
      [5, "Pantry", "cream", "island", "plant"],
      [2, "Rose path", "grass", "pine", "flower"],
    ],
    [58, 25],
    [8, 5, 2],
    [],
    [],
  ),
  place(
    "Starlight Inn",
    "Take the left door to the guest rooms.",
    "inn",
    ["#665099", "#f3b481", "#24234d", "#ffc9a5"],
    [
      [8, "Reception", "plum", "books", "lamp"],
      [7, "Twin suite", "rose", "cot", "cot"],
      [4, "Reading nook", "honey", "shelf", "couch"],
      [1, "Attic", "plum", "globe", "dresser"],
    ],
    [78, 47, 14],
    [7, 4, 1],
    [],
    [],
  ),
  place(
    "Orchard Run",
    "Follow the blossom trail past the fountain.",
    "grove",
    ["#458354", "#ffdb88", "#1c6957", "#fff6c6"],
    [
      [8, "Orchard", "grass", "tree", "flower"],
      [9, "Rose beds", "clover", "flower", "flower"],
      [6, "Spring", "stone", "fountain", "tree"],
      [5, "Meadow", "grass", "tree", "pine"],
      [2, "Arbor", "clover", "flower", "tree"],
    ],
    [25],
    [9, 5, 2],
    [],
    [
      [6, 1.6, 0.95],
      [5, 1.7, -1.6],
    ],
    [89, 69, 56, 58],
  ),
  place(
    "Sugar Bakery",
    "Skirt the cat in the cake shop.",
    "bakery",
    ["#cf5461", "#ffdda8", "#8a4f50", "#ffdaa6"],
    [
      [8, "Café", "cream", "cake", "couch"],
      [5, "Cake shop", "rose", "cake", "cake"],
      [4, "Bakehouse", "cream", "oven", "stove"],
      [1, "Flour mill", "honey", "barrel", "crates"],
      [2, "Pick-up", "rose", "island", "cake"],
    ],
    [58, 45, 14, 12],
    [8, 4, 1, 2],
    [[5, "cat"]],
    [],
  ),
  place(
    "Moon Library",
    "Sneak between the stacks. Hide on teal leaves.",
    "library",
    ["#324979", "#ffbf62", "#131e42", "#ffc391"],
    [
      [8, "Bookshop", "honey", "shelf", "books"],
      [7, "Archives", "plum", "shelf", "shelf"],
      [4, "Map room", "navy", "globe", "books"],
      [5, "Study", "plum", "books", "lamp"],
      [6, "Stacks", "honey", "shelf", "books"],
      [3, "Observatory", "navy", "globe", "globe"],
    ],
    [78, 47, 45, 56, 36],
    [7, 4, 5, 6, 3],
    [
      [7, "cat", true],
      [6, "cat"],
    ],
    [[5, 1.85, -1.8]],
  ),
  place(
    "Pirate Wharf",
    "Watch for dogs on the docks.",
    "harbor",
    ["#89503e", "#ffd385", "#2089a6", "#ffdfb2"],
    [
      [8, "Jetty", "deck", "barrel", "boat"],
      [9, "Boathouse", "deck", "boat", "barrel"],
      [6, "Customs", "navy", "crates", "books"],
      [5, "Pier", "deck", "barrel", "boat"],
      [4, "Fish market", "deck", "crates", "barrel"],
      [1, "Warehouse", "honey", "crates", "crates"],
      [2, "Lighthouse", "cream", "tower", "globe"],
    ],
    [89, 69, 56, 45, 14, 12],
    [8, 9, 6, 4, 1, 2],
    [
      [6, "dog"],
      [4, "cat", true],
    ],
    [
      [9, 1.55, -1.65],
      [1, 1.55, 0.93],
    ],
    [58],
  ),
  place(
    "Crystal Spa",
    "Cross the tiled pools and avoid the attendants.",
    "spa",
    ["#358798", "#b0f4f2", "#175070", "#d6faff"],
    [
      [8, "Lobby", "aqua", "fountain", "plant"],
      [7, "Sauna", "honey", "barrel", "lamp"],
      [4, "Hot pool", "aqua", "plant", "pool"],
      [1, "Ice room", "ice", "gem", "pool"],
      [2, "Mist hall", "aqua", "statue", "fountain"],
      [5, "Showers", "ice", "sink", "bath"],
      [6, "Spa deck", "deck", "plant", "pool"],
      [3, "Lagoon", "aqua", "bath", "flower"],
    ],
    [78, 47, 14, 12, 25, 56, 36, 23],
    [7, 4, 1, 2, 5, 6, 3],
    [
      [4, "human"],
      [2, "dog", true],
      [6, "human"],
    ],
    [
      [7, 1.5, -1.6],
      [5, 1.6, -1.6],
      [3, 1.5, 1.45],
    ],
  ),
  place(
    "Royal Museum",
    "Recover the cheese from every gallery.",
    "museum",
    ["#893863", "#ffca5f", "#312748", "#ffdbbb"],
    [
      [8, "Rotunda", "marble", "statue", "statue"],
      [9, "Gold hall", "plum", "gem", "throne"],
      [6, "Sculpture", "marble", "statue", "statue"],
      [3, "Jewels", "navy", "gem", "gem"],
      [2, "Gallery", "marble", "globe", "statue"],
      [1, "Relics", "plum", "statue", "tower"],
      [4, "Exhibition", "marble", "gem", "globe"],
      [7, "West wing", "navy", "books", "gem"],
    ],
    [89, 69, 36, 23, 12, 14, 47, 78],
    [8, 9, 6, 3, 2, 1, 4, 7],
    [
      [9, "cat"],
      [3, "human", true],
      [1, "dog"],
      [4, "human"],
    ],
    [
      [9, 1.6, -1.5],
      [3, 1.6, -1.6],
      [1, 1.45, -1.55],
      [4, 1.45, 0.94],
    ],
  ),
  place(
    "Frost Castle",
    "Cross the frozen court to the throne room.",
    "frost",
    ["#425996", "#b0e5ff", "#283969", "#d3e7ff"],
    [
      [8, "Drawbridge", "deck", "tower", "tower"],
      [7, "Pine gate", "ice", "pine", "pine"],
      [4, "Dungeon", "stone", "barrel", "crates"],
      [1, "West tower", "ice", "tower", "gem"],
      [5, "Courtyard", "stone", "statue", "fountain"],
      [9, "Barracks", "honey", "cot", "crates"],
      [6, "Armory", "stone", "statue", "tower"],
      [3, "East tower", "ice", "gem", "pine"],
      [2, "Throne room", "navy", "throne", "throne"],
    ],
    [78, 47, 14, 45, 56, 69, 89, 36, 23, 12],
    [8, 7, 4, 1, 5, 9, 6, 3, 2],
    [
      [7, "dog"],
      [4, "human"],
      [6, "dog"],
      [3, "cat", true],
      [2, "human", true],
    ],
    [
      [7, 1.6, -1.7],
      [4, 1.55, 0.93],
      [5, 1.7, -1.6],
      [6, 1.6, -1.6],
      [2, 1.5, -1.5],
    ],
  ),
  {
    ...manor,
    name: "Midnight House",
    tip: "Explore every room. All six guards are on duty.",
    theme: "manor",
    paint: "#407891",
    trim: "#f2bd79",
    ground: "#17464b",
    sun: "#fff0cf",
    rooms: [],
    routes: [],
    food: [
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
    ],
    traps: [
      [-8, -2.45],
      [7, -6.85],
      [-10, 8.3],
      [9, 4.5],
      [2, -3],
      [-3, -14],
    ],
  },
];

import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Rect } from "./house";
import type { Level } from "./stages";
const cream = "#fff0c3",
  oak = "#ad5430",
  gold = "#ffb948",
  dark = "#30223b",
  mint = "#36ada0",
  red = "#d73738",
  peach = "#ffa973",
  blue = "#314575";
function batch(staticProps = false) {
  const parts: T.BufferGeometry[] = [];
  const cells = new Map<string, T.BufferGeometry[]>();
  function add(
    g: T.BufferGeometry,
    c: string,
    x: number,
    y: number,
    z: number,
    w = 1,
    h = 1,
    d = 1,
    rz = 0,
    rx = 0,
  ) {
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute("uv");
    g.scale(w, h, d).rotateX(rx).rotateZ(rz).translate(x, y, z);
    const color = new T.Color(c),
      array = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < array.length; i += 3) color.toArray(array, i);
    g.setAttribute("color", new T.BufferAttribute(array, 3));
    if (staticProps) {
      const key = Math.floor(x / 5) + "," + Math.floor(z / 5);
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key)!.push(g);
    } else parts.push(g);
  }
  const box = (
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0,
  ) =>
    add(
      r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d),
      c,
      x,
      y,
      z,
    );
  const orb = (
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
    a = 0,
  ) =>
    add(
      new T.SphereGeometry(1, staticProps ? 8 : 12, staticProps ? 6 : 8),
      c,
      x,
      y,
      z,
      w,
      h,
      d,
      a,
    );
  const pot = (
    c: string,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    b = r,
  ) => add(new T.CylinderGeometry(r, b, h, staticProps ? 10 : 16), c, x, y, z);
  const finish = (pieces = parts) => {
    const geom = mergeGeometries(pieces);
    const obj = new T.Mesh(
      geom,
      new T.MeshLambertMaterial({ vertexColors: true }),
    );
    obj.castShadow = obj.receiveShadow = true;
    return obj;
  };
  return { box, orb, pot, add, finish, cells };
}
export function interior(level: Level) {
  const { fixtures, hides, traps, rooms, theme, exit } = level;
  const tutorial = theme === "cottage";
  const { box, orb, pot, add, finish, cells } = batch(true);
  if (rooms.length) landscape(level, { box, orb, pot, add });
  else {
    const plank = ["#d78a52", "#eaa767", "#e69a5a", "#dc9056"];
    // The roofless house sits in a small moonlit orchard.
    box("#17464b", 0, -1.08, -4, 155, 1, 140);
    for (const side of [-1, 1])
      for (let j = -8; j <= 8; j++) {
        const size = 1.35 + 0.45 * Math.sin(j * 18 + side);
        for (const [x, z] of [
          [j * 2.18, -4 + side * 16.6],
          [side * 17.4, j * 2.18 - 4],
        ]) {
          orb("#205a56", x, -0.09, z, size, 0.86, size);
          orb("#317766", x + 0.2, 0.18, z - 0.24, size * 0.8, 0.84, size * 0.8);
          for (let i = 0; i < 3; i++)
            orb(
              i ? "#ffc25f" : "#e46470",
              x + Math.cos(i * 2 + j) * 0.55,
              0.98,
              z + Math.sin(i * 2 + j) * 0.42,
              0.088,
            );
        }
      }
    box("#683433", 0, -0.4, -4, 30.5, 0.7, 28.5);
    for (let j = 0; j < 25; j++)
      for (let i = 0; i < 6; i++)
        box(
          plank[(j * 7 + i * 3 + Math.floor(j / 3)) % 4],
          -12.5 + i * 5,
          -0.055,
          -9.6 + j * 0.8,
          4.982,
          0.1,
          0.786,
        );
    for (let j = 0; j < 10; j++)
      for (let i = 0; i < 10; i++) {
        box(
          (j + i) % 2 ? "#91c9c6" : "#ddf0de",
          4.075 + i * 1.15,
          0,
          0.5 + j,
          1.14,
          0.024,
          0.99,
        );
        box(
          (j + i) % 2 ? "#e7ba8b" : "#ffe5b9",
          4.075 + i * 1.15,
          0,
          -0.5 - j,
          1.14,
          0.024,
          0.99,
        );
      }
    box("#6bb35f", 0, -0.01, -14, 30, 0.055, 8);
    for (let i = 0; i < 7; i++)
      box(
        "#edcc8e",
        Math.sin(i) * 0.23,
        0.035,
        -10.7 - i,
        1.8,
        0.06,
        0.85,
        0.03,
      );
    for (let i = 1; i < 100; i++) {
      const x = Math.sin(i * 44) * 13.8,
        z = -14 + 3.5 * Math.sin(i * 15.4);
      if (Math.abs(x) > 2.1) {
        pot(i % 3 ? "#90cf63" : "#449962", x, 0.08, z, 0.04, 0.16, 0.1);
        if (i % 4 === 0)
          orb(i % 8 ? cream : "#ff8588", x, 0.2, z, 0.105, 0.075, 0.105);
      }
    }
  }
  function rug(x: number, z: number, w: number, d: number, c: string) {
    box(c, x, 0.026, z, w, 0.045, d);
    box(cream, x, 0.052, z, w - 0.22, 0.016, d - 0.22);
    box(c, x, 0.065, z, w - 0.31, 0.012, d - 0.31);
    for (const k of [-1, 1])
      for (let i = -2; i <= 2; i++)
        box(
          gold,
          x + i * 0.24,
          0.076,
          z + k * (d / 2 - 0.44),
          0.13,
          0.012,
          0.13,
        );
  }
  if (!rooms.length) {
    rug(0, 4.8, 3.5, 8.4, "#ae3346");
    rug(-9.9, -5, 6.4, 5.3, "#357783");
    rug(-10, 4.4, 6, 6.1, "#986392");
  }
  function plant(x: number, y: number, z: number, r: number) {
    pot("#db6543", x, y + 0.37 * r, z, 0.51 * r, 0.74 * r, 0.37 * r);
    pot("#ffc477", x, y + 0.7 * r, z, 0.55 * r, 0.13 * r);
    for (let i = -2; i <= 2; i++)
      orb(
        i % 2 ? "#28946a" : "#69be55",
        x + i * r * 0.22,
        y + r * 1.12,
        z + Math.cos(i * 4) * 0.19 * r,
        0.21 * r,
        0.63 * r,
        0.23 * r,
        -i * 0.46,
      );
  }
  function lamp(x: number, y: number, z: number) {
    pot(gold, x, y + 0.07, z, 0.34, 0.14);
    pot(oak, x, y + 0.42, z, 0.07, 0.7);
    pot("#ffcf70", x, y + 0.85, z, 0.3, 0.52, 0.49);
  }
  for (const [kind, x, z, w, d] of fixtures) {
    const B = (c: string, y: number, h: number, ww = w, dd = d, r = 0.07) =>
      box(c, x, y, z, ww, h, dd, r);
    if (landmark(kind, x, z, w, d, level, { box, orb, pot, add })) continue;
    if (kind === "plant") {
      plant(x, 0, z, 1);
      continue;
    }
    if (kind === "tree" || kind === "bush") {
      if (kind === "tree") pot(oak, x, 1.25, z, 0.3, 2.5, 0.62);
      for (let i = -1; i <= 1; i++)
        orb(
          i ? "#378951" : "#81c84b",
          x + i * 1.17,
          kind === "tree" ? 2.9 - Math.abs(i) * 0.6 : 0.56,
          z,
          1.16,
          kind === "tree" ? 1.4 : 0.74,
          0.99,
        );
      continue;
    }
    if (kind === "sofa") {
      B("#154563", 0.38, 0.67);
      box("#28818b", x, 1.14, z - 0.7, w, 1.75, 0.56, 0.22);
      for (const i of [-1, 0, 1]) {
        box("#54b6ae", x + i * 1.49, 0.81, z + 0.17, 1.46, 0.4, 1.3, 0.14);
        if (i) {
          box("#21808c", x + i * 2.5, 0.9, z, 0.61, 1.15, d, 0.22);
          orb(
            i > 0 ? gold : "#ff8970",
            x + i * 1.65,
            1.35,
            z,
            0.51,
            0.54,
            0.24,
            i * 0.4,
          );
        }
      }
    } else if (kind === "bed") {
      B(oak, 0.36, 0.6);
      B(cream, 0.79, 0.46);
      box(oak, x, 1, z - 2.3, w, 1.97, 0.26, 0.12);
      box("#8051b5", x, 1, z + 0.76, w + 0.04, 0.36, 3.5, 0.17);
      for (const i of [-1, 1])
        box(cream, x + i, 1.19, z - 1.48, 1.78, 0.43, 0.95, 0.2);
      for (let i = 0; i < 4; i++)
        box("#ce8bd7", x, 1.19, z - 0.56 + i * 0.85, w - 0.24, 0.025, 0.072);
    } else if (kind === "bath" || kind === "toilet") {
      B("#e4f9f9", 0.48, 0.85, w * 0.86, d * 0.85, 0.3);
      B("#ffffff", 0.89, 0.3, w, d, 0.14);
      B("#55c7e0", 1.05, 0.035, w - 0.55, d - 0.5, 0.015);
      if (kind === "bath") {
        orb(gold, x + 1, 1.24, z, 0.28);
        orb(gold, x + 1.19, 1.46, z, 0.18);
        orb("#ed7735", x + 1.38, 1.45, z, 0.1, 0.06, 0.08);
      } else box(cream, x, 1.18, z - 0.82, w, 1.48, 0.55, 0.16);
    } else if (kind === "shelf") {
      B(oak, 0.15, 0.3);
      for (let i = 0; i < 3; i++) {
        for (let j = -3; j <= 3; j++)
          box(
            [mint, red, gold, blue][(j + i + 4) % 4],
            x,
            0.66 + i * 0.9,
            z + j * 0.48,
            0.93,
            0.72,
            0.37,
          );
        B(oak, 1.09 + i * 0.9, 0.13);
      }
    } else if (["table", "lamp", "coffee"].includes(kind)) {
      for (const i of [-1, 1])
        for (const j of [-1, 1])
          box(
            "#773431",
            x + i * w * 0.39,
            0.4,
            z + j * d * 0.36,
            0.15,
            0.8,
            0.15,
          );
      B("#e39350", 0.84, 0.18);
      if (kind === "lamp") lamp(x, 0.93, z);
      else {
        plant(x, 0.94, z - (kind === "table" ? 1 : 0), 0.67);
        box(red, x, 0.99, z + 0.42, 0.7, 0.11, 0.48);
        box(cream, x, 1.1, z + 0.42, 0.63, 0.09, 0.43);
      }
    } else {
      B(kind === "dresser" ? oak : "#25897e", 0.68, 1.33);
      B(kind === "island" ? "#edac5c" : cream, 1.43, 0.21, w + 0.13, d + 0.12);
      for (const i of [-1, 1]) {
        box(
          kind === "dresser" ? "#d98551" : "#45aa97",
          x + i * w * 0.24,
          0.71,
          z + d * 0.5,
          w * 0.44,
          1.02,
          0.06,
        );
        orb(gold, x + i * 0.24, 1, z + d * 0.5 + 0.1, 0.1);
      }
      if (kind === "stove") {
        for (const i of [-1, 1]) pot(dark, x + i * 0.89, 1.56, z, 0.64, 0.05);
        pot(red, x + 0.89, 1.85, z, 0.58, 0.54);
        pot(cream, x + 0.89, 2.13, z, 0.62, 0.08);
        orb(dark, x + 0.89, 2.23, z, 0.13);
        box(dark, x, 0.71, z + d / 2 + 0.08, 2, 0.88, 0.08);
      } else if (kind === "sink") {
        B("#65959e", 1.55, 0.05, 1.99, 1.14);
        B("#ace0dc", 1.58, 0.03, 1.76, 0.97);
        pot(gold, x, 1.88, z - 0.6, 0.074, 0.74);
        box(gold, x, 2.22, z - 0.32, 0.14, 0.14, 0.66);
      } else if (kind === "island") {
        box(red, x - 0.9, 1.55, z, 0.86, 0.035, d);
        pot(cream, x + 0.6, 1.7, z, 0.67, 0.33, 0.36);
        for (let i = 0; i < 5; i++)
          orb(
            i % 2 ? red : gold,
            x + 0.6 + Math.sin(i * 2) * 0.38,
            1.94,
            z + Math.cos(i * 2) * 0.3,
            0.235,
          );
      } else {
        lamp(x - 1, 1.54, z);
        plant(x + 1, 1.54, z, 0.65);
      }
    }
  }
  if (!rooms.length) {
    // Exposed board joints, carpet embroidery and flower motifs.
    for (let i = 0; i < 25; i++) {
      const z = -9.6 + i * 0.8;
      for (const x of [-2.8, 2.8, -7.2, -12.3])
        box("#b97646", x + 0.28 * (i % 3), 0.001, z, 0.021, 0.007, 0.73);
    }
    for (let i = 0; i < 11; i++) {
      for (const x of [-1.35, 1.35]) {
        const a = new T.BoxGeometry(0.14, 0.008, 0.14).rotateY(Math.PI / 4);
        add(a, "#e68653", x, 0.078, 1.55 + i * 0.65);
      }
    }
  }
  for (const [x, z] of hides) {
    pot("#106762", x, 0.057, z, 1.06, 0.105);
    pot("#62fff1", x, 0.117, z, 0.99, 0.025);
    pot("#16989b", x, 0.134, z, 0.88, 0.02);
    for (let j = -1; j <= 1; j++)
      for (const i of [-1, 1])
        orb(
          j ? "#228e65" : "#5ec769",
          x + j * 0.45,
          0.3,
          z + i * 0.54,
          0.37,
          0.34,
          0.29,
        );
  }
  if (tutorial)
    for (let z = 5.95; z > -13.8; z -= 1.25) {
      if ([5, -3, -11].some((center) => Math.abs(center - z) < 0.65)) continue;
      for (const side of [-1, 1])
        add(
          new T.BoxGeometry(0.47, 0.04, 0.12).rotateY(-side * 0.6),
          "#fff694",
          side * 0.16,
          0.115,
          z,
        );
    }
  for (const [x, z] of traps) {
    box("#a72434", x, 0.089, z, 1.22, 0.16, 1.26, 0.07);
    for (const i of [-1, 0, 1])
      for (const j of [-1, 0, 1])
        pot("#fff0c2", x + i * 0.36, 0.31, z + j * 0.36, 0.01, 0.32, 0.15);
  }
  const [gx, gz] = exit;
  for (const sign of [-1, 1]) {
    box(oak, gx + sign * 1.25, 1.55, gz, 0.3, 3.1, 0.35);
    orb(gold, gx + sign * 1.25, 3.15, gz, 0.22);
    box(cream, gx + sign * 1.25, 2.33, gz, 0.39, 0.19, 0.44);
    box(gold, gx + sign * 1.25, 0.28, gz, 0.5, 0.56, 0.5, 0.07);
  }
  box("#126150", gx, 2.68, gz, 2.83, 0.85, 0.32, 0.1);
  for (const sign of [-1, 1])
    add(
      new T.BoxGeometry(0.67, 0.17, 0.09),
      cream,
      gx + sign * 0.23,
      2.73,
      gz + 0.19,
      1,
      1,
      1,
      -sign * 0.65,
    );
  box(cream, gx, 2.53, gz + 0.19, 0.17, 0.34, 0.09);
  box("#35e6ae", gx, 0.065, gz, 2.15, 0.06, 1.15);
  const group = new T.Group();
  for (const pieces of cells.values()) group.add(finish(pieces));
  return group;
}
export function wall([x, z, w, d]: Rect, level: Level) {
  const { box, finish } = batch();
  const garden = z === -18 || ["harbor", "grove"].includes(level.theme);
  const h = garden ? 0.75 : level.theme === "frost" ? 2.85 : 2.45;
  box(level.paint, 0, h / 2, 0, w, h, d);
  for (const y of [0.16, h])
    box(level.trim, 0, y, 0, w + 0.08, 0.18, d + 0.08, 0.035);
  for (let i = -Math.max(w, d) / 2 + 0.14; i < Math.max(w, d) / 2; i += 1.5)
    box(
      level.theme === "manor" ? "#5897a2" : level.trim,
      w > d ? i : 0,
      h / 2,
      w > d ? 0 : i,
      w > d ? 0.13 : w + 0.03,
      h,
      w > d ? d + 0.03 : 0.13,
    );
  if (w > 7 && !garden && !level.rooms.length) {
    for (const side of [-1, 1]) {
      const xx = w * 0.28 * side;
      box("#754130", xx, 1.68, d / 2 + 0.04, 1.75, 1.36, 0.11, 0.05);
      box(cream, xx, 1.68, d / 2 + 0.1, 1.56, 1.17, 0.05);
      box("#76bed4", xx, 1.68, d / 2 + 0.13, 1.39, 1, 0.035);
      box(gold, xx + 0.32, 1.93, d / 2 + 0.16, 0.29, 0.29, 0.033, 0.015);
      box("#408870", xx, 1.36, d / 2 + 0.17, 1.39, 0.37, 0.04);
    }
  }
  const mesh = finish();
  mesh.position.set(x, 0, z);
  mesh.material.transparent = true;
  return mesh;
}
export function character(kind: "mouse" | "dog" | "cat" | "human") {
  const group = new T.Group(),
    body = new T.Group();
  group.add(body);
  const { orb, box, pot, add, finish } = batch();
  const mouse = kind === "mouse",
    human = kind === "human",
    cat = kind === "cat";
  const coat = mouse
    ? "#928798"
    : human
      ? "#4285a5"
      : cat
        ? "#f58830"
        : "#bb602f";
  const fur = mouse ? "#ffc1ae" : cat ? cream : "#67322c";
  const head = human ? 2.6 : mouse ? 1.06 : 1.18;
  const front = human ? 0 : mouse ? 0.12 : 0.5;
  if (human) {
    orb(peach, 0, head, 0, 0.56, 0.62, 0.55);
    orb("#623036", 0, 2.97, -0.08, 0.6, 0.38, 0.58);
    orb("#623036", 0, 3.24, -0.35, 0.35);
    pot(coat, 0, 1.55, 0, 0.46, 1.34, 0.57);
    box("#f6d590", 0, 1.39, 0.42, 0.76, 1, 0.15, 0.06);
    for (const i of [-1, 1]) {
      orb(coat, i * 0.54, 1.86, 0, 0.2, 0.35, 0.25);
      orb(peach, i * 0.58, 1.43, 0.05, 0.16, 0.34, 0.18);
      orb(peach, i * 0.52, head, 0, 0.13);
    }
    orb("#d35744", 0, 2.39, 0.515, 0.12, 0.04, 0.05);
  } else {
    orb(
      coat,
      0,
      mouse ? 0.58 : 0.76,
      mouse ? 0 : -0.16,
      mouse ? 0.39 : 0.53,
      mouse ? 0.46 : 0.54,
      mouse ? 0.35 : 0.88,
    );
    orb(cream, 0, mouse ? 0.55 : 0.78, mouse ? 0.23 : 0.29, 0.29, 0.33, 0.18);
    orb(red, 0, head - 0.28, front, 0.46, 0.135, 0.46);
    orb(gold, 0, head - 0.31, front + 0.44, 0.09);
    if (mouse) box(red, -0.31, 0.78, -0.25, 0.22, 0.12, 0.65, 0.06);
    for (const i of [-1, 1]) {
      if (cat) {
        add(
          new T.ConeGeometry(0.27, 0.55, 8),
          coat,
          i * 0.37,
          head + 0.44,
          front,
          1,
          1,
          1,
          -i * 0.25,
        );
        orb("#ff9c94", i * 0.38, head + 0.45, front + 0.14, 0.13, 0.16, 0.05);
      } else {
        const y = head + (mouse ? 0.35 : 0.02),
          x = i * (mouse ? 0.405 : 0.55);
        orb(
          mouse ? coat : fur,
          x,
          y,
          front - 0.13,
          mouse ? 0.364 : 0.224,
          mouse ? 0.375 : 0.51,
          0.18,
          -i * 0.25,
        );
        if (mouse) orb(fur, x, y, front - 0.024, 0.278, 0.294, 0.13);
      }
      if (mouse) orb(coat, i * 0.36, 0.59, 0.14, 0.12, 0.23, 0.16, i * 0.4);
    }
    orb(
      coat,
      0,
      head,
      front,
      mouse ? 0.49 : 0.6,
      mouse ? 0.45 : 0.56,
      mouse ? 0.437 : 0.54,
    );
    for (const i of [-1, 1])
      orb(
        cream,
        i * 0.105,
        head - 0.09,
        front + (mouse ? 0.38 : 0.47),
        0.18,
        0.136,
        0.165,
      );
  }
  for (const i of [-1, 1]) {
    const x = i * (mouse ? 0.203 : 0.231),
      z = front + (mouse ? 0.39 : 0.5);
    orb("#241932", x, head + 0.055, z, 0.084, 0.12, 0.065);
    orb("#ffffff", x - 0.018, head + 0.1, z + 0.05, 0.032);
    if (!human)
      orb("#ff9b8a", i * 0.317, head - 0.066, z - 0.078, 0.075, 0.043, 0.048);
  }
  orb(
    mouse ? "#f46577" : human ? "#eb8963" : dark,
    0,
    head - 0.032,
    front + (human ? 0.55 : mouse ? 0.552 : 0.64),
    0.105,
    0.074,
    0.088,
  );
  body.add(finish());
  const limbs: T.Group[] = [];
  for (const i of [-1, 1])
    for (const j of human || mouse ? [0] : [-1, 1]) {
      const limb = new T.Group(),
        part = batch();
      limb.position.set(
        i * (mouse ? 0.18 : 0.28),
        human ? 1 : mouse ? 0.32 : 0.59,
        j * 0.46,
      );
      if (human) part.pot(blue, 0, -0.4, 0, 0.18, 0.85);
      else part.orb(coat, 0, -0.13, 0, 0.14, 0.24, 0.145);
      part.orb(
        human ? dark : mouse ? fur : cream,
        0,
        -limb.position.y + 0.13,
        0.077,
        human ? 0.211 : 0.148,
        0.13,
        human ? 0.31 : 0.2,
      );
      limb.add(part.finish());
      group.add(limb);
      limbs.push(limb);
    }
  const tail = new T.Group();
  if (!human) {
    const t = batch();
    const path = new T.CatmullRomCurve3([
      new T.Vector3(),
      new T.Vector3(0.1, mouse ? -0.16 : 0.2, -0.4),
      new T.Vector3(0.28, mouse ? -0.18 : 0.63, -0.76),
      new T.Vector3(0.47, mouse ? 0.055 : 0.84, -0.64),
    ]);
    t.add(
      new T.TubeGeometry(path, 16, mouse ? 0.038 : 0.125, 7, false),
      mouse ? "#ff9686" : coat,
      0,
      0,
      0,
    );
    tail.add(t.finish());
    tail.position.set(0, mouse ? 0.37 : 0.81, mouse ? -0.25 : -0.76);
    body.add(tail);
  }
  let phase = 0;
  function animate(dt: number, speed: number, t: number, angle: number) {
    phase += speed * dt * (mouse ? 4.9 : 3.5);
    const beat = Math.sin(phase) * Math.min(1, speed);
    group.rotation.y +=
      Math.atan2(
        Math.sin(angle - group.rotation.y),
        Math.cos(angle - group.rotation.y),
      ) *
      (1 - Math.exp(-dt * 17));
    body.position.y = 0.02 * Math.sin(t * 4) + 0.065 * Math.abs(beat);
    body.rotation.z = beat * 0.048;
    tail.rotation.y = 0.48 * Math.sin(t * 5);
    limbs.forEach(
      (l, i) => (l.rotation.x = beat * (i === 0 || i === 3 ? 1 : -1) * 0.65),
    );
  }
  return { group, animate };
}
export function wedge() {
  const b = batch();
  const shape = new T.Shape();
  shape.moveTo(-0.43, -0.31);
  shape.lineTo(0.43, -0.31);
  shape.lineTo(0, 0.44);
  shape.closePath();
  b.add(
    new T.ExtrudeGeometry(shape, {
      depth: 0.32,
      bevelSegments: 2,
      bevelSize: 0.035,
      bevelThickness: 0.035,
    }),
    "#ffcc13",
    0,
    -0.16,
    0,
    1,
    1,
    1,
    0,
    -Math.PI / 2,
  );
  for (const [x, z, r] of [
    [-0.22, 0.19, 0.096],
    [0.13, 0.13, 0.073],
    [0, -0.142, 0.068],
  ])
    b.orb("#d97106", x, 0.2, z, r, 0.013, r);
  b.orb("#d97106", 0, 0, 0.35, 0.097, 0.097, 0.013);
  const obj = b.finish();
  obj.material.emissive.set("#f39900");
  obj.material.emissiveIntensity = 0.58;
  return obj;
}

type Tools = Pick<ReturnType<typeof batch>, "box" | "orb" | "pot" | "add">;
const floors: Record<string, string[]> = {
  honey: ["#dc945b", "#e8a564"],
  deck: ["#ad6747", "#bc7848"],
  grass: ["#77be58", "#73b952"],
  clover: ["#56ab77", "#5fb376"],
  stone: ["#9a8793", "#ad9ba1"],
  cream: ["#fff1cd", "#edba87"],
  plum: ["#925385", "#834d80"],
  rose: ["#f79d9c", "#ffd4b1"],
  navy: ["#3b497b", "#394372"],
  aqua: ["#7ad7d3", "#ccefeb"],
  ice: ["#9ec6f2", "#d9eaff"],
  marble: ["#ffeedc", "#cfaf9a"],
};
function landscape(level: Level, { box, orb, pot, add }: Tools) {
  const { rooms, theme, ground, paint, trim } = level;
  const water = theme === "harbor" || theme === "spa";
  const winter = theme === "frost";
  box(ground, 0, -1.32, 0, 155, 1, 140);
  // Surround the silhouette with water glints, snowdrifts or blossoming trees.
  for (let i = 0; i < 360; i++) {
    const x = Math.sin(i * 83.123) * 24,
      z = -3 + Math.sin(i * 37.3) * 23;
    if (rooms.some((r) => Math.abs(x - r.x) < 5.2 && Math.abs(z - r.z) < 5.2))
      continue;
    if (water) {
      box(
        i % 3 ? "#6fd4cc" : "#a8e7ea",
        x,
        -0.805,
        z,
        0.35 + (i % 6) * 0.18,
        0.036,
        0.104,
      );
      if (i % 12 === 0) {
        pot("#318256", x, -0.75, z, 0.55, 0.11);
        orb("#ff989d", x, -0.59, z, 0.2);
      }
    } else {
      const r = 0.32 + Math.abs(Math.sin(i)) * 1.18;
      orb(
        winter ? "#8dacdc" : i % 2 ? "#256755" : "#23584b",
        x,
        -0.55,
        z,
        r,
        r * 0.86,
        r,
      );
      orb(
        winter
          ? "#e4f3ff"
          : theme === "inn"
            ? "#754f8f"
            : theme === "bakery"
              ? "#de7886"
              : "#4d9355",
        x,
        -0.3 + r * 0.28,
        z,
        r * 0.82,
        r * 0.55,
        r * 0.8,
      );
      if (i % 3 === 0) orb(trim, x, 0.04 + r * 0.62, z, 0.133);
    }
  }
  for (const { x, z, floor, id } of rooms) {
    box("#67384a", x, -0.39, z, 8, 0.72, 8);
    const timber = floor === "honey" || floor === "deck";
    const garden = floor === "clover" || floor === "grass";
    const cols = timber ? 2 : 8;
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < 8; j++) {
        box(
          floors[floor][(i + j) % 2],
          x - 4 + ((i + 0.5) * 8) / cols,
          -0.036,
          z - 3.5 + j,
          8 / cols - (garden ? 0 : 0.013),
          0.072,
          garden ? 1 : 0.986,
        );
        if (timber)
          for (const side of [-1, 1])
            pot(
              "#965537",
              x - 2 + 4 * i + side * 1.8,
              0.006,
              z - 3.5 + j,
              0.036,
              0.014,
            );
        if (garden && Math.abs(i - 3.5) > 1 && Math.abs(j - 3.5) > 1) {
          pot("#348445", x - 3.5 + i, 0.09, z - 3.5 + j, 0.039, 0.18);
          orb(
            j % 2 ? "#ffac94" : cream,
            x - 3.5 + i,
            0.19,
            z - 3.5 + j,
            0.106,
            0.082,
            0.106,
          );
        }
      }
    if (garden || floor === "stone") {
      for (let i = -3; i < 4; i++)
        box(
          garden ? "#f3d597" : "#c3b3bc",
          x + Math.sin(i * 3.7) * 0.23,
          0.014,
          z + i,
          1.62,
          0.035,
          0.86,
          0.013,
        );
    } else if (!timber || theme === "cottage") {
      const c =
        theme === "spa"
          ? "#19869b"
          : theme === "library"
            ? "#ac4248"
            : theme === "bakery"
              ? "#c54a62"
              : theme === "inn"
                ? "#a74d76"
                : paint;
      for (const [r, h, col] of [
        [2.04, 0.015, c],
        [1.92, 0.031, trim],
        [1.85, 0.045, c],
      ] as const)
        pot(col, x, h, z, r, 0.014);
      for (let k = 0; k < 12; k++)
        add(
          new T.BoxGeometry(0.15, 0.015, 0.15).rotateY(Math.PI / 4),
          trim,
          x + 1.58 * Math.sin((k * Math.PI) / 6),
          0.061,
          z + 1.58 * Math.cos((k * Math.PI) / 6),
        );
    }
    // Decorate the back of closed rooms only, leaving doorways clear.
    const sealed = !rooms.some((r) => r.id === id - 3);
    if (sealed && id !== rooms.at(-1)?.id && id !== 2 && !garden && !water) {
      box(oak, x, 1.55, z - 3.79, 2.36, 1.59, 0.13, 0.05);
      box(
        theme === "inn" || theme === "library" ? "#39477e" : "#73cadd",
        x,
        1.56,
        z - 3.71,
        2.13,
        1.34,
        0.06,
      );
      orb("#ffed96", x + 0.57, 1.87, z - 3.65, 0.202, 0.2, 0.037);
      box(cream, x, 1.54, z - 3.59, 0.076, 1.31, 0.08);
      box(cream, x, 1.53, z - 3.6, 2.15, 0.08, 0.08);
      box(trim, x, 0.81, z - 3.56, 2.51, 0.15, 0.38);
    }
    if (theme === "harbor") {
      for (const i of [-1, 1]) {
        pot(oak, x + i * 3.69, 0.59, z + 3.71, 0.21, 1.8);
        pot(cream, x + i * 3.69, 1.45, z + 3.71, 0.23, 0.13);
      }
    }
  }
}

function landmark(
  kind: string,
  x: number,
  z: number,
  w: number,
  d: number,
  level: Level,
  { box, orb, pot, add }: Tools,
) {
  const { trim, theme, paint } = level;
  const ice = theme === "frost";
  const B = (color: string, y: number, h: number, width = w, depth = d) =>
    box(color, x, y, z, width, h, depth, 0.085);
  const jewel = (dx: number, y: number, dz: number, r: number, c: string) =>
    add(new T.OctahedronGeometry(1), c, x + dx, y, z + dz, r, r * 1.55, r);
  switch (kind) {
    case "cot":
      B(oak, 0.36, 0.57);
      B(cream, 0.73, 0.32);
      B(ice ? blue : "#de7997", 0.99, 0.28);
      box(oak, x, 1, z - 1.53, w, 1.94, 0.2, 0.09);
      box(cream, x, 1.23, z - 1, w * 0.85, 0.3, 0.77, 0.14);
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          pot(oak, x + i, yBed(j) / 2, z + j * 1.48, 0.1, yBed(j));
          orb(gold, x + i, yBed(j), z + j * 1.48, 0.145);
        }
      for (let i = 0; i < 3; i++)
        box(trim, x, 1.14, z + i * 0.54, 2.14, 0.022, 0.08);
      break;
    case "couch":
      B(paint, 0.55, 0.82);
      box(paint, x, 1.21, z - 0.6, w, 1.35, 0.43, 0.19);
      for (const i of [-1, 1]) {
        box("#7dd2bc", x + i * 0.71, 1, z + 0.12, 1.33, 0.35, 1.2, 0.14);
        box(paint, x + i * 1.51, 1, z, 0.45, 0.78, d, 0.18);
        orb(
          i === 1 ? gold : "#ff846b",
          x + i * 0.86,
          1.52,
          z - 0.12,
          0.38,
          0.37,
          0.23,
          i * 0.38,
        );
      }
      break;
    case "flower":
      B(oak, 0.28, 0.51);
      B("#4c9547", 0.54, 0.13);
      for (let i = -2; i <= 2; i++)
        for (const j of [-1, 1]) {
          const a = x + i * 0.45,
            b = z + j * 0.38;
          pot("#297242", a, 0.82, b, 0.05, 0.6);
          for (let k = 0; k < 5; k++)
            orb(
              j === 1 ? "#ff7689" : "#fff4dc",
              a + Math.cos(k * 1.257) * 0.135,
              1.09,
              b + Math.sin(k * 1.257) * 0.135,
              0.112,
            );
          orb(gold, a, 1.18, b, 0.085);
        }
      break;
    case "pine":
      pot(oak, x, 0.68, z, 0.22, 1.35);
      for (let i = 0; i < 3; i++) {
        pot(
          i % 2 ? "#26815e" : "#136557",
          x,
          1.33 + i * 0.72,
          z,
          0.04,
          1.59,
          1.19 - 0.22 * i,
        );
        if (ice)
          pot("#e2f6ff", x, 1.61 + i * 0.72, z, 0.03, 1.13, 0.86 - i * 0.16);
      }
      break;
    case "pool":
      B("#f3e7c8", 0.25, 0.46);
      B("#24b6bd", 0.5, 0.12, w - 0.29, d - 0.29);
      for (let i = 0; i < 9; i++)
        orb(
          "#acfbf5",
          x + Math.sin(5 * i) * 0.91,
          0.61,
          z + Math.cos(i) * 0.75,
          0.12,
        );
      break;
    case "fountain":
      pot(cream, x, 0.28, z, 1.24, 0.55, 1);
      pot("#41cbef", x, 0.57, z, 1.09, 0.09);
      pot(cream, x, 1, z, 0.17, 1, 0.3);
      pot(trim, x, 1.5, z, 0.78, 0.34, 0.32);
      pot("#69dbff", x, 1.69, z, 0.7, 0.06);
      orb(gold, x, 1.9, z, 0.26);
      for (let i = 0; i < 7; i++) {
        const a = (i * Math.PI * 2) / 7;
        for (let j = 0; j < 6; j++)
          orb(
            "#89e6ff",
            x + Math.cos(a) * (0.69 + j * 0.055),
            1.66 - 0.037 * j * j,
            z + Math.sin(a) * (0.69 + j * 0.055),
            0.085,
            0.124,
            0.085,
          );
      }
      break;
    case "oven":
      B("#a7473f", 0.79, 1.54);
      orb("#cc6042", x, 1.49, z, w / 2, 0.89, 0.96);
      box(oak, x + 0.72, 2.27, z, 0.56, 1.26, 0.57);
      box(cream, x + 0.72, 2.94, z, 0.75, 0.18, 0.73);
      box("#462839", x, 1.1, z + 0.98, 1.88, 1.22, 0.22, 0.11);
      for (let i = -2; i <= 2; i++)
        orb(
          i % 2 ? gold : "#ff7221",
          x + i * 0.31,
          0.84,
          z + 1.13,
          0.152,
          i % 2 ? 0.45 : 0.29,
          0.1,
        );
      break;
    case "cake":
      pot("#a74863", x, 0.56, z, 0.89, 1.12);
      pot(cream, x, 1.12, z, 1.15, 0.16);
      for (const j of [0, 1]) {
        const r = 0.91 - j * 0.35;
        pot("#d2784e", x, 1.43 + j * 0.51, z, r, 0.51);
        pot(j ? cream : "#ff8cac", x, 1.66 + j * 0.51, z, r + 0.03, 0.19);
        for (let i = 0; i < 9; i++)
          orb(
            j ? red : cream,
            x + r * 0.83 * Math.cos(i * 0.698),
            1.79 + j * 0.51,
            z + r * 0.83 * Math.sin(i * 0.698),
            0.126,
          );
      }
      orb(red, x, 2.45, z, 0.24);
      break;
    case "books":
      B(oak, 0.64, 1.24);
      B("#de8c50", 1.29, 0.17, w + 0.12, d + 0.08);
      for (let i = 0; i < 4; i++)
        box(
          [blue, red, cream, mint][i],
          x - 0.56,
          1.45 + 0.15 * i,
          z,
          0.93,
          0.15,
          0.62,
        );
      pot(gold, x + 0.72, 1.7, z, 0.069, 0.8);
      pot("#ffe075", x + 0.72, 2.1, z, 0.32, 0.52, 0.54);
      break;
    case "globe":
      pot(oak, x, 0.16, z, 0.82, 0.3);
      pot(gold, x, 0.67, z, 0.15, 1);
      orb("#3387c7", x, 1.79, z, 0.86);
      add(new T.TorusGeometry(0.96, 0.047, 6, 28), gold, x, 1.79, z);
      for (let i = 0; i < 8; i++)
        orb(
          "#83bc61",
          x + 0.74 * Math.sin(i * 2),
          1.79 + 0.25 * Math.cos(i),
          z + 0.74 * Math.cos(i * 2),
          0.23,
          0.29,
          0.22,
        );
      break;
    case "crates":
      for (const i of [-1, 1, 0]) {
        const y = i ? 0.61 : 1.78;
        box("#b96f34", x + i * 0.59, y, z, 1.16, 1.16, 1.23, 0.05);
        for (const k of [-1, 1])
          add(
            new T.BoxGeometry(0.13, 1.38, 0.08),
            trim,
            x + i * 0.59,
            y,
            z + 0.63,
            1,
            1,
            1,
            k * 0.78,
          );
      }
      break;
    case "barrel":
      pot("#b26739", x, 0.79, z, 0.63, 1.55);
      for (const y of [0.18, 0.81, 1.42]) pot(dark, x, y, z, 0.667, 0.103);
      pot("#edaf61", x, 1.57, z, 0.58, 0.06);
      break;
    case "boat":
      B("#97432c", 0.47, 0.75);
      B(cream, 0.82, 0.13, w + 0.11, d + 0.11);
      B("#378ba1", 0.93, 0.12, w - 0.27, d - 0.25);
      pot(oak, x, 1.97, z, 0.073, 2.5);
      for (const k of [-1, 1]) {
        const sail = new T.Shape();
        sail.moveTo(k * 0.09, 0);
        sail.lineTo(k * 1.29, 0);
        sail.lineTo(k * 0.09, k > 0 ? 1.76 : 1.3);
        sail.closePath();
        add(
          new T.ExtrudeGeometry(sail, { depth: 0.05, bevelEnabled: false }),
          k === 1 ? cream : red,
          x,
          1.24,
          z,
        );
      }
      break;
    case "tower":
      pot(ice ? "#9ba8cb" : cream, x, 1.35, z, 0.74, 2.7, 0.93);
      for (let i = 0; i < 7; i++)
        box(
          ice ? cream : red,
          x + 0.72 * Math.sin(i * 0.898),
          2.88,
          z + 0.72 * Math.cos(i * 0.898),
          0.39,
          0.52,
          0.39,
        );
      box(blue, x, 1.77, z + 0.84, 0.27, 0.69, 0.13);
      pot(trim, x, 2.58, z, 0.89, 0.16);
      break;
    case "throne":
      B(gold, 0.43, 0.64);
      box(gold, x, 1.68, z - 0.72, 2, 2.93, 0.32, 0.14);
      box("#af2244", x, 1.76, z - 0.52, 1.74, 2.42, 0.25, 0.12);
      B("#ba2449", 0.92, 0.44);
      for (const i of [-1, 1]) {
        box(gold, x + i * 0.93, 1.25, z, 0.27, 0.61, d);
        orb(trim, x + i * 0.86, 3.2, z - 0.7, 0.19);
      }
      jewel(0, 3.24, -0.69, 0.26, "#3becff");
      break;
    case "statue":
    case "gem":
      B(cream, 0.55, 1);
      B(gold, 1.08, 0.18, w + 0.12, d + 0.12);
      if (kind === "gem") {
        jewel(0, 2.05, 0, 0.65, ice ? "#7de6ff" : "#fb398d");
        jewel(0.27, 2.33, 0.31, 0.17, "#ffebcc");
      } else {
        orb(cream, x, 1.68, z, 0.43, 0.61, 0.36);
        orb(cream, x, 2.27, z, 0.58, 0.54, 0.48);
        for (const i of [-1, 1]) {
          orb(cream, x + i * 0.49, 2.63, z, 0.32);
          orb(oak, x + i * 0.22, 2.37, z + 0.42, 0.06);
        }
        orb(gold, x, 2.21, z + 0.51, 0.127);
      }
      break;
    default:
      return false;
  }
  return true;
}
function yBed(j: number) {
  return j < 0 ? 2 : 1.19;
}

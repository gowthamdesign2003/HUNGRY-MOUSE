import * as Phaser from "phaser";
import { initial, kitchen, ray, step, type Point, type Round } from "./kitchen";

export type Controls = {
  paused: boolean;
  dir: Point;
  run: boolean;
  noise: number;
};
export type Status = Pick<Round, "hidden" | "result" | "stars" | "spotted"> & {
  count: number;
  time: number;
  alert: number;
};
export function mount(
  parent: HTMLElement,
  input: Controls,
  report: (s: Status) => void,
) {
  const s = initial();
  class Kitchen extends Phaser.Scene {
    preload() {
      this.load.image("room", "/kitchen.webp");
      this.load.spritesheet("actors", "/actors.webp", {
        frameWidth: 320,
        frameHeight: 320,
      });
    }
    create() {
      this.add.image(480, 270, "room").setDisplaySize(960, 540);
      this.add.rectangle(480, 270, 960, 540, 0x190d39, 0.15);
      const sprite = (x: number, y: number, i: number, size: number) =>
        this.add.image(x, y, "actors", i).setDisplaySize(size, size);
      const hole = sprite(...(kitchen.exit as [number, number]), 3, 91);
      for (const [x, y] of kitchen.hides) {
        this.add.ellipse(x, y, 95, 49, 0x301428, 0.35);
        this.add
          .ellipse(x, y - 4, 91, 46, 0x11475c)
          .setStrokeStyle(3, 0x65e9db);
        this.add
          .ellipse(x, y - 4, 81, 37, 0x1c6974)
          .setStrokeStyle(1, 0xffefac);
        this.add
          .text(x, y - 4, "HIDE", { font: "bold 13px Arial", color: "#fffbdc" })
          .setOrigin(0.5);
      }
      const cone = this.add.graphics();
      const food = kitchen.cheese.map(([x, y], i) => {
        const shadow = this.add.ellipse(0, 13, 35, 9, 0x3b1430, 0.43);
        const wedge = sprite(0, 0, 2, 47);
        const shine = this.add.text(14, -24, "✦", {
          fontSize: "18px",
          color: "#fffde1",
        });
        this.tweens.add({
          targets: [wedge, shine],
          y: "-=5",
          duration: 660,
          delay: i * 137,
          yoyo: true,
          repeat: -1,
        });
        return this.add.container(x, y, [shadow, wedge, shine]);
      });
      const actor = (frame: number, size: number) => {
        const base = this.add.ellipse(
          0,
          0,
          size * 0.71,
          size * 0.2,
          0x221127,
          0.46,
        );
        const art = sprite(0, 0, frame, size).setOrigin(0.5, 0.81);
        const group = this.add.container(0, 0, [base, art]);
        return (p: Point, dx: number, moving: boolean, hidden = false) => {
          group
            .setPosition(p.x, p.y)
            .setDepth(p.y)
            .setAlpha(hidden ? 0.45 : 1);
          if (Math.abs(dx) > 0.001) art.setFlipX(dx < 0);
          const beat = Math.sin(s.elapsed * (moving ? (frame ? 12 : 21) : 4));
          art.y = moving ? -Math.abs(beat) * 5 : 0;
          art.angle = moving ? beat * 5 : 0;
          art.displayHeight = size * (1 + beat * (moving ? 0.045 : 0.017));
        };
      };
      const cat = actor(1, 86),
        mouse = actor(0, 61);
      let last = "";
      this.events.on("update", (_: number, ms: number) => {
        if (input.paused || s.result) return;
        const old = { ...s.mouse };
        step(s, input.dir, input.run, input.noise, Math.min(0.05, ms / 1000));
        const c = s.cat;
        cone
          .clear()
          .fillStyle(s.alert ? 0xff253a : 0xffeda4, 0.36)
          .beginPath()
          .moveTo(c.x, c.y);
        for (let j = -30; j <= 30; j++) {
          const a = s.angle + j * 0.019,
            r = ray(c, a);
          cone.lineTo(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r);
        }
        cone.closePath().fillPath();
        cat(c, Math.cos(s.angle), true);
        mouse(
          s.mouse,
          s.mouse.x - old.x,
          s.mouse.x !== old.x || s.mouse.y !== old.y,
          s.hidden,
        );
        s.picked.forEach((i) => {
          const item = food[i];
          if (item.active) {
            item.setActive(false);
            this.tweens.add({
              targets: item,
              y: item.y - 40,
              alpha: 0,
              scale: 1.4,
              duration: 220,
            });
          }
        });
        if (s.picked.size === 10)
          hole.setScale(0.3 + 0.026 * Math.sin(8 * s.elapsed));
        const status = {
          count: s.picked.size,
          time: Math.floor(s.elapsed),
          hidden: s.hidden,
          alert: Math.round(s.alert * 100),
          result: s.result,
          stars: s.stars,
          spotted: s.spotted,
        };
        const key = JSON.stringify(status);
        if (key !== last) {
          last = key;
          report(status);
        }
      });
    }
  }
  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    width: 960,
    height: 540,
    scene: Kitchen,
    audio: { noAudio: true },
    banner: false,
    fps: { target: 60 },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  });
  return () => game.destroy(true);
}

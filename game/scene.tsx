import { type Level } from "./stages";
import { Canvas, useFrame } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { character, interior, wall, wedge } from "./models";
import { createHouse, ready, sight, type Controls, type Status } from "./house";
type Props = {
  level: Level;
  input: Controls;
  report: (s: Status) => void;
  zoom: number;
  frozen: boolean;
};
function glow() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!,
    g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "#fff893");
  g.addColorStop(0.5, "#ffbb224a");
  g.addColorStop(1, "#ffb20000");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(canvas);
}
function build(level: Level) {
  const { food, walls } = level;
  const sim = createHouse(level),
    root = new T.Group();
  const mouse = character("mouse"),
    panels = walls.map((rect) => wall(rect, level));
  root.add(interior(level), ...panels, mouse.group);
  const tex = glow();
  const portal = new T.Mesh(
    new T.PlaneGeometry(2.18, 2.28),
    new T.MeshBasicMaterial({
      color: "#57ffcc",
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  portal.position.set(level.exit[0], 1.2, level.exit[1]);
  root.add(portal);
  const burst = new T.InstancedMesh(
    new T.OctahedronGeometry(0.104),
    new T.MeshBasicMaterial({ color: "#ffdb41" }),
    16,
  );
  burst.frustumCulled = false;
  const spark = new T.Object3D();
  let collected = -1;
  root.add(burst);
  const snow = level.theme === "frost";
  const motes = new T.InstancedMesh(
    new T.SphereGeometry(0.042, 5, 4),
    new T.MeshBasicMaterial({
      color: snow ? "#efffff" : level.theme === "grove" ? "#ffd9ef" : "#ffdb85",
      transparent: true,
      opacity: 0.76,
    }),
    snow ? 340 : 65,
  );
  motes.frustumCulled = false;
  root.add(motes);
  const treats = food.map(([x, z]) => {
    const item = wedge(),
      halo = new T.Sprite(
        new T.SpriteMaterial({
          map: tex,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      );
    halo.scale.setScalar(2.25);
    item.position.set(x, 0.58, z);
    root.add(item, halo);
    return { item, halo };
  });
  const patrols = sim.enemies.map((e) => {
    const actor = character(e.kind);
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(26 * 3), 3),
    );
    geometry.setIndex(
      Array.from({ length: 24 }, (_, i) => [0, i + 1, i + 2]).flat(),
    );
    const cone = new T.Mesh(
      geometry,
      new T.MeshBasicMaterial({
        side: T.DoubleSide,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      }),
    );
    cone.frustumCulled = false;
    root.add(actor.group, cone);
    return { actor, cone, e };
  });
  let last = "",
    angle = 0.36,
    elapsed = 0;
  function update(
    camera: T.Camera,
    input: Controls,
    report: Props["report"],
    zoom: number,
    dt: number,
  ) {
    const s = sim.s,
      ox = s.x,
      oz = s.z;
    const active = !input.paused && !s.result;
    const time = active ? Math.min(0.1, dt) : 0;
    elapsed += time;
    for (let rest = time; rest > 0; rest -= 1 / 60)
      sim.tick(input, Math.min(rest, 1 / 60));
    const speed = Math.hypot(s.x - ox, s.z - oz) / (time || 1);
    if (speed > 0.01) angle = Math.atan2(s.x - ox, s.z - oz);
    mouse.group.position.set(s.x, 0.073, s.z);
    mouse.group.scale.setScalar(s.hidden ? 0.62 : 1);
    mouse.animate(time, speed, elapsed, angle);
    for (const { actor, cone, e } of patrols) {
      actor.group.position.set(e.p[0], 0.075, e.p[1]);
      actor.animate(time, e.speed, elapsed, e.angle);
      cone.position.set(e.p[0], 0.092, e.p[1]);
      cone.material.color.set(e.warning ? "#ff2733" : "#ff9d12");
      const pos = cone.geometry.attributes.position;
      for (let j = 0; j <= 24; j++) {
        const a = e.angle - 0.55 + (1.1 * j) / 24,
          r = sight(e.p, a, e.range, level.blocks);
        pos.setXYZ(j + 1, Math.sin(a) * r, 0, Math.cos(a) * r);
      }
      pos.needsUpdate = true;
    }
    treats.forEach(({ item, halo }, i) => {
      if (item.visible && s.mask & (1 << i)) {
        burst.position.copy(item.position);
        collected = elapsed;
      }
      item.visible = halo.visible = !(s.mask & (1 << i));
      item.position.y = 0.61 + 0.13 * Math.sin(3 * elapsed + i);
      item.rotation.y = elapsed * 1.6;
      halo.position.copy(item.position);
    });
    portal.visible = s.count === food.length;
    portal.material.opacity = 0.47 + 0.16 * Math.sin(elapsed * 5);
    const age = elapsed - collected;
    burst.visible = age < 0.58;
    if (burst.visible) {
      for (let i = 0; i < burst.count; i++) {
        const a = i * 2.4,
          r = age * (1.45 + (i % 4) * 0.66);
        spark.position.set(
          Math.sin(a) * r,
          (4 + (i % 3)) * age - 7 * age * age,
          Math.cos(a) * r,
        );
        spark.rotation.set(age * 8, a, age * 6);
        spark.scale.setScalar(1 - age / 0.58);
        spark.updateMatrix();
        burst.setMatrixAt(i, spark.matrix);
      }
      burst.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < motes.count; i++) {
      const phase = elapsed * 0.76 + i * 33.21;
      spark.position.set(
        Math.sin(i * 613) * 13 + Math.sin(phase) * 0.6,
        snow
          ? 6 - ((i * 2.38 + elapsed * 1.65) % 6)
          : 1.85 + Math.sin(phase) * 1.35,
        Math.cos(i * 38) * 12 - 3,
      );
      spark.scale.setScalar(snow ? 1 : 0.76 + 0.56 * Math.cos(phase * 2));
      spark.updateMatrix();
      motes.setMatrixAt(i, spark.matrix);
    }
    motes.instanceMatrix.needsUpdate = true;
    panels.forEach((mesh, i) => {
      const [x, z, w, d] = walls[i];
      const occluded =
        Math.abs(s.x - x) < w / 2 + 0.85 &&
        s.z < z + d / 2 + 0.1 &&
        s.z > z - d / 2 - 3.6;
      mesh.material.opacity = T.MathUtils.damp(
        mesh.material.opacity,
        occluded ? 0.13 : 1,
        15,
        dt,
      );
      mesh.material.depthWrite = mesh.material.opacity > 0.96;
    });
    const k = last ? 1 - Math.exp(-dt * 8) : 1;
    // At maximum zoom out, frame the full property on landscape screens.
    const overview = T.MathUtils.smoothstep(zoom, 15, 25);
    const wide = (camera as T.PerspectiveCamera).aspect > 1.25;
    camera.position.lerp(
      new T.Vector3(
        wide ? s.x * (1 - overview) : s.x,
        zoom,
        T.MathUtils.lerp(Math.min(s.z, 6.25), -0.75, overview) + zoom * 0.73,
      ),
      k,
    );
    camera.lookAt(
      camera.position.x,
      0,
      camera.position.z - camera.position.y * 0.73 - 0.65,
    );
    const snap = {
      ...s,
      x: Math.round(s.x * 3) / 3,
      z: Math.round(s.z * 3) / 3,
    };
    const key = JSON.stringify(snap);
    if (last !== key) {
      report(snap);
      last = key;
    }
  }
  return {
    root,
    update,
    dispose() {
      sim.dispose();
      tex.dispose();
      root.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Sprite) {
          if (o instanceof T.InstancedMesh) o.dispose();
          if (o instanceof T.Mesh) o.geometry.dispose();
          o.material.dispose();
        }
      });
    },
  };
}
function House({ level, input, report, zoom }: Props) {
  const [world, setWorld] = useState<ReturnType<typeof build>>();
  const frame = useRef(0);
  const slow = useRef(0);
  useEffect(() => {
    let live = true,
      stage: ReturnType<typeof build> | undefined;
    ready().then(() => {
      if (live) {
        stage = build(level);
        setWorld(stage);
      }
    });
    return () => {
      live = false;
      stage?.dispose();
    };
  }, [level]);
  useFrame(({ camera, gl, setDpr }, dt) => {
    if (world) {
      if (
        !input.paused &&
        dt > 0.045 &&
        slow.current < 20 &&
        ++slow.current === 20
      ) {
        setDpr(0.75);
      }
      world.update(camera, input, report, zoom, dt);
      gl.shadowMap.autoUpdate = false;
      if (frame.current++ % (slow.current >= 20 ? 10 : 3) === 0)
        gl.shadowMap.needsUpdate = true;
    }
  });
  return (
    <>
      <PerspectiveCamera
        makeDefault
        fov={48}
        near={0.1}
        far={95}
        position={[0, 12, 16]}
      />
      <color attach="background" args={["#15213b"]} />
      <hemisphereLight args={["#fff3df", "#f3b598", 1.6]} />
      <directionalLight
        castShadow
        position={[-9, 21, 9]}
        intensity={2.15}
        color={level.sun}
        shadow-mapSize={[1536, 1536]}
        shadow-camera-left={-23}
        shadow-camera-right={23}
        shadow-camera-top={23}
        shadow-camera-bottom={-23}
        shadow-normalBias={0.025}
        shadow-bias={-0.00025}
      />
      <directionalLight
        position={[4, 5, -6]}
        intensity={0.86}
        color="#aacaff"
      />
      {world && <primitive object={world.root} />}
    </>
  );
}
export default function Stage(props: Props) {
  return (
    <Canvas
      frameloop={props.frozen ? "demand" : "always"}
      shadows="percentage"
      dpr={[1, 1.35]}
      gl={{ antialias: true, powerPreference: "low-power" }}
      fallback={<p>Enable WebGL 2 to enter the house.</p>}
    >
      <House {...props} />
    </Canvas>
  );
}

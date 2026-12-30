// Render the actual level models from an elevated, three-quarter angle.
import * as T from "three";
import { stages } from "../game/stages";
import { interior, wall, wedge, character } from "../game/models";
const gl = new T.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
});
gl.setSize(512, 336);
gl.shadowMap.enabled = true;
document.body.append(gl.domElement);
Object.assign(window, {
  renderPlace: (i: number) => {
    const level = stages[i],
      scene = new T.Scene();
    scene.background = new T.Color(level.ground);
    scene.add(interior(level), ...level.walls.map((r) => wall(r, level)));
    for (const [x, z] of level.food) {
      const cheese = wedge();
      cheese.position.set(x, 0.63, z);
      cheese.rotation.y = 0.45;
      scene.add(cheese);
    }
    for (const [kind, , [x, z]] of level.routes) {
      const guard = character(kind);
      guard.group.position.set(x, 0, z);
      scene.add(guard.group);
    }
    const mouse = character("mouse").group;
    mouse.position.set(level.spawn[0], 0.1, level.spawn[1]);
    scene.add(mouse);
    const key = new T.DirectionalLight(level.sun, 2.3);
    key.position.set(-8, 24, 9);
    key.castShadow = true;
    key.shadow.mapSize.set(1536, 1536);
    Object.assign(key.shadow.camera, {
      left: -23,
      right: 23,
      top: 23,
      bottom: -23,
    });
    key.shadow.normalBias = 0.025;
    scene.add(new T.HemisphereLight("#fff3e6", "#fdb583", 1.76), key);
    const [x, z, width, side] = [
      [0, 2, 18, 1],
      [-5, 1, 21, -1],
      [4, 0, 22, 1],
      [-4, -4, 24, -1],
      [0, -2, 28, 1],
      [0, -2, 29, -1],
      [0, -3, 31, 1],
      [0, -3, 32, -1],
      [0, -3, 33, 1],
      [0, -3, 39, -1],
    ][i];
    const h = (width * 336) / 512,
      camera = new T.OrthographicCamera(
        -width / 2,
        width / 2,
        h / 2,
        -h / 2,
        0.1,
        130,
      );
    camera.position.set(x + side * 17, 39, z + 24);
    camera.lookAt(x, 0.8, z);
    gl.render(scene, camera);
    scene.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    key.shadow.dispose();
  },
});

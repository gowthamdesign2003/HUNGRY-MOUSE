import type { Level } from "./stages";
import { type Status } from "./house";
export default function MapView({ hud, level }: { hud: Status; level: Level }) {
  const { food, traps, walls, hides, exit, rooms } = level;
  return (
    <svg aria-label="House map" viewBox="-16 -19 32 30">
      {rooms.length ? (
        rooms.map(({ x, z, id }) => (
          <rect
            key={id}
            x={x - 4}
            y={z - 4}
            width={8}
            height={8}
            fill={level.paint}
          />
        ))
      ) : (
        <rect x="-15" y="-18" width="30" height="8" fill="#22655c" />
      )}
      <rect
        x={exit[0] - 1.5}
        y={exit[1] - 0.7}
        width="3"
        height="1.5"
        fill={hud.count === food.length ? "#80ff64" : "#eee"}
      />
      {walls.map(([x, z, w, d], i) => (
        <rect
          key={i}
          x={x - w / 2}
          y={z - d / 2}
          width={w}
          height={d}
          fill="#aab3d9"
        />
      ))}
      {traps.map(([x, z], i) => (
        <circle key={i} cx={x} cy={z} r=".45" fill="#f44" />
      ))}
      {hides.map(([x, z], i) => (
        <circle key={i} cx={x} cy={z} r=".52" fill="#5cd5c2" />
      ))}
      {food.map(([x, z], i) =>
        hud.mask & (1 << i) ? null : (
          <circle key={i} cx={x} cy={z} r=".72" fill="#ffce32" />
        ),
      )}
      <circle
        cx={hud.x}
        cy={hud.z}
        r="1"
        fill="white"
        stroke="#653cff"
        strokeWidth=".38"
      />
    </svg>
  );
}

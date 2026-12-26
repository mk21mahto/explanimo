import { GRID, GROUND_Y, isLine, partCentre, partSize, type DrawingScene as Scene, type Move, type Part, type Point } from "@explanimo/shared/drawing";
import type { ReactNode } from "react";
import { Easing, interpolate, random } from "remotion";
import { PartPicture, palette, visible, type Background } from "./parts.tsx";

export const PANEL = 850;
const U = PANEL / GRID;
const smooth = Easing.inOut(Easing.cubic);
const ramp = (t: number, at: number, seconds = 0.5, easing: (n: number) => number = Easing.out(Easing.cubic)) =>
  interpolate(t, [at, at + seconds], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing });

const fills: Record<Background, string> = { light: "#DCE7FF", warm: "#FFEBD3", sky: "#7FB0FF", night: "#111B33" };
const grass: Record<Background, [string, string]> = {
  light: ["#2E9E6B", "#268A5C"], warm: ["#2E9E6B", "#268A5C"], sky: ["#2E9E6B", "#268A5C"], night: ["#1F6B50", "#195843"],
};
const floor: Record<Background, string> = { light: "#BFD1F7", warm: "#F6D3A8", sky: "#5B95FF", night: "#25335A" };

type Cue = { move: Move; time: number };

const Line = ({ part, color, progress, id }: { part: Part; color: string; progress: number; id: string }) => {
  const [x1, y1] = part.at.map((n) => n * U) as Point;
  const [x2, y2] = (part.to ?? part.at).map((n) => n * U) as Point;
  const length = Math.hypot(x2 - x1, y2 - y1) || 1;
  const bend = part.type === "path" ? Math.min(110, length * 0.22) : 0;
  // The curve always bows upwards.
  const side = x2 >= x1 ? 1 : -1;
  const cx = (x1 + x2) / 2 + ((y2 - y1) / length) * bend * side;
  const cy = (y1 + y2) / 2 - ((x2 - x1) / length) * bend * side;
  const d = `M${x1},${y1} Q${cx},${cy} ${x2},${y2}`;
  const angle = (Math.atan2(y2 - cy, x2 - cx) * 180) / Math.PI;
  return (
    <g fill="none" stroke={color} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" opacity={progress > 0 ? 1 : 0}>
      <mask id={id} maskUnits="userSpaceOnUse" x={0} y={0} width={PANEL} height={PANEL}>
        <path d={d} pathLength={1} stroke="#fff" strokeWidth={30} strokeDasharray="1 1" strokeDashoffset={1 - progress} strokeLinecap="butt" />
      </mask>
      <path d={d} strokeDasharray={part.type === "path" ? "4 24" : undefined} mask={`url(#${id})`} />
      {part.type === "arrow" && <path d="M-26,-20 L0,0 L-26,20" transform={`translate(${x2} ${y2}) rotate(${angle})`} opacity={ramp(progress, 0.8, 0.2)} />}
      {part.type === "path" && <circle cx={x2} cy={y2} r={11} fill={color} stroke="none" opacity={ramp(progress, 0.85, 0.15)} />}
    </g>
  );
};

/** One part at one moment: every movement it has had so far is applied. */
const AnimatedPart = ({ part, scene, cues, index, start, t }: { part: Part; scene: Scene; cues: Cue[]; index: number; start: number; t: number }) => {
  const background = scene.background;
  const mine = cues.filter((cue) => cue.move.part === part.id).sort((a, b) => a.time - b.time);
  const entrance = mine.find(({ move }) => move.do === "appear" || move.do === "draw");
  const since = entrance?.time ?? start + 0.1 + index * 0.08;
  const id = `${scene.id}-${part.id}`.replace(/[^\w-]/g, "_");

  let [x, y] = part.at;
  let scale = 1, fade = 1, pulse = 0, split = 0, scatter = 0, moving = false;
  let level: number | undefined;
  for (const { move, time } of mine) {
    if (move.do === "move" && move.to) {
      const p = ramp(t, time, 1.4, smooth), [toX, toY] = move.to;
      x += (toX - x) * p;
      y += (toY - y) * p;
      moving ||= p > 0 && p < 1;
    }
    if (move.do === "grow") scale += ((move.by ?? 1.3) - scale) * ramp(t, time, 0.9, smooth);
    if (move.do === "fade") fade *= 1 - ramp(t, time, 0.6);
    if (move.do === "split") split = ramp(t, time, 0.7);
    if (move.do === "scatter") scatter = ramp(t, time, 1.1);
    if (move.do === "fill") level = (level ?? 0) + (1 - (level ?? 0)) * ramp(t, time, 1.4, smooth);
    if (move.do === "empty") level = (level ?? 1) * (1 - ramp(t, time, 1.2, smooth));
    if (move.do === "highlight") pulse = Math.max(pulse, ramp(t, time, 0.25) - ramp(t, time + 0.5, 0.5));
  }

  [x, y] = partCentre(part, scene, [x, y], scale);

  if (isLine(part)) {
    const color = visible(part.color, background);
    return <g opacity={fade}><Line part={part} color={color} progress={ramp(t, since, 0.8, smooth)} id={`draw-${id}`} /></g>;
  }

  const [width, height] = partSize(part).map((n) => n * U) as Point;
  if (part.type === "label") {
    const p = ramp(t, since, 0.4);
    return (
      <text x={x * U} y={y * U + 14 + (1 - p) * 18} opacity={p * fade} fontSize={42} fontWeight={700} letterSpacing="-0.01em" textAnchor="middle"
        fill={visible(part.color === "yellow" && background !== "night" ? "navy" : part.color, background)}
        transform={`translate(${x * U} ${y * U}) scale(${1 + pulse * 0.12}) translate(${-x * U} ${-y * U})`}>
        {part.text}
      </text>
    );
  }

  const drawn = entrance?.move.do === "draw" ? ramp(t, since, 0.9, smooth) : 1;
  const enter = entrance?.move.do === "draw" ? (t >= since ? 1 : 0) : ramp(t, since, 0.5, Easing.out(Easing.back(1.4)));
  const local = (Math.max(width, height) / 200) * scale * enter * (1 + pulse * 0.14);
  const picture = <PartPicture part={part} state={{ t, scatter: part.type === "particles" ? scatter : 0, moving, background, level: level ?? 1 }} />;
  let content: ReactNode = picture;
  // A jar shows its own level, because the glass stays the same.
  if (level !== undefined && part.type !== "jar")
    content = (
      <>
        <g opacity={0.22}>{picture}</g>
        <clipPath id={`fill-${id}`}><rect x={-120} y={100 - 200 * level} width={240} height={200} /></clipPath>
        <g clipPath={`url(#fill-${id})`}>{picture}</g>
      </>
    );
  if (split > 0) {
    const crack = "0,-110 -14,-60 12,-30 -12,4 12,36 0,110";
    content = [-1, 1].map((side) => (
      <g key={side} transform={`translate(${side * 16 * split} 0) rotate(${side * 9 * split} 0 90)`}>
        <clipPath id={`split-${id}-${side}`}><polygon points={`${side * 130},-110 ${crack} ${side * 130},110`} /></clipPath>
        <g clipPath={`url(#split-${id}-${side})`}>{picture}</g>
      </g>
    ));
  }
  const bursting = scatter > 0 && part.type !== "particles";
  return (
    <g transform={`translate(${x * U} ${y * U}) scale(${Math.max(0, local)})`} opacity={fade}>
      <clipPath id={`draw-${id}`}><rect x={-110} y={-110} width={220 * drawn} height={220} /></clipPath>
      {pulse > 0 && <circle r={112} fill={visible(part.color, background)} opacity={0.2 * pulse} />}
      <g clipPath={drawn < 1 ? `url(#draw-${id})` : undefined} opacity={bursting ? 1 - ramp(scatter, 0, 0.35) : 1}>{content}</g>
      {bursting && Array.from({ length: 16 }, (_, i) => {
        const angle = i * 0.3927 + random(`a${i}`) * 0.3, reach = 20 + scatter * (70 + random(`d${i}`) * 90);
        return <circle key={i} cx={Math.cos(angle) * reach} cy={Math.sin(angle) * reach} r={10 - scatter * 5} fill={visible(part.color, background)} opacity={1 - scatter} />;
      })}
    </g>
  );
};

/** Draws one scene at time t. `cueTimes` holds one time for each move, in the same order. */
export const DrawingPanel = ({ scene, cueTimes, start, t }: { scene: Scene; cueTimes: number[]; start: number; t: number }) => {
  const cues = scene.moves.map((move, i) => ({ move, time: cueTimes[i] ?? start }));
  const ground = GROUND_Y * U, clip = `panel-${scene.id}`.replace(/[^\w-]/g, "_");
  return (
    <svg width={PANEL} height={PANEL} viewBox={`0 0 ${PANEL} ${PANEL}`} fontFamily="inherit">
      <clipPath id={clip}><rect width={PANEL} height={PANEL} rx={44} /></clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect width={PANEL} height={PANEL} fill={fills[scene.background]} />
        {scene.background === "night" && Array.from({ length: 26 }, (_, i) => (
          <circle key={i} cx={random(`x${i}`) * PANEL} cy={random(`y${i}`) * PANEL * 0.7} r={1.5 + random(`r${i}`) * 2.5} fill="#fff" opacity={0.35} />
        ))}
        {scene.ground === "grass" && (
          <>
            <ellipse cx={PANEL * 0.88} cy={ground + 158} rx={560} ry={176} fill={grass[scene.background][1]} />
            <rect y={ground - 4} width={PANEL} height={PANEL} fill={grass[scene.background][0]} />
          </>
        )}
        {scene.ground === "floor" && <rect y={ground - 4} width={PANEL} height={PANEL} fill={floor[scene.background]} />}
        {scene.parts.map((part, i) => <AnimatedPart key={part.id} part={part} scene={scene} cues={cues} index={i} start={start} t={t} />)}
      </g>
    </svg>
  );
};

export { palette, ramp };

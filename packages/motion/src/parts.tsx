import type { Part } from "@explanimo/shared/drawing";
import type { LucideIcon } from "lucide-react";
import {
  AlarmClock, Award, Bed, Bike, BookOpen, Briefcase, Calendar, Camera, Car, Check, Coffee, Coins, Compass, Dumbbell,
  Eye, Flag, Flame, Frown, Gift, Hand, Handshake, Image, KeyRound, Leaf, Lightbulb, Lock, Luggage, Mail, Map as MapIcon, MapPin,
  MessageCircle, Microscope, Music, Palette, Pencil, Pill, Plane, Puzzle, CircleQuestionMark, Repeat, Rocket, Search, Shield, Ship,
  Smartphone, Smile, Snowflake, Star, Target, Tent, Thermometer, TrainFront, TriangleAlert, Trophy, Umbrella, Users, Utensils, Wifi, X, Zap,
} from "lucide-react";
import type { ReactNode } from "react";
import { random } from "remotion";

export type Background = "light" | "warm" | "sky" | "night";

export const palette = {
  navy: "#111B33", blue: "#4C82FF", red: "#FF5A4F", orange: "#FF9A3D", yellow: "#FFC93C",
  green: "#2E9E6B", purple: "#8B6CF6", grey: "#8E9BBD", white: "#FFFFFF",
} as const;
export type ColorName = keyof typeof palette;

/** Swaps a colour that would disappear on this background. */
export function visible(color: ColorName, background: Background): string {
  if (color === "navy" && background === "night") return palette.white;
  if (color === "white" && (background === "light" || background === "warm")) return palette.navy;
  if (color === "blue" && background === "sky") return palette.navy;
  if (color === "grey" && background === "sky") return palette.white;
  return palette[color];
}

const icons: Record<string, LucideIcon> = {
  airplane: Plane, alarm: AlarmClock, award: Award, bed: Bed, bike: Bike, book: BookOpen, briefcase: Briefcase, bulb: Lightbulb,
  calendar: Calendar, camera: Camera, car: Car, chat: MessageCircle, check: Check, coffee: Coffee, coins: Coins, compass: Compass,
  cross: X, dumbbell: Dumbbell, eye: Eye, flag: Flag, flame: Flame, food: Utensils, gift: Gift, hand: Hand, handshake: Handshake,
  key: KeyRound, leaf: Leaf, lock: Lock, luggage: Luggage, map: MapIcon, medicine: Pill, message: Mail, microscope: Microscope,
  music: Music, palette: Palette, pencil: Pencil, phone: Smartphone, photo: Image, pin: MapPin, puzzle: Puzzle,
  question: CircleQuestionMark, repeat: Repeat, rocket: Rocket, search: Search, shield: Shield, ship: Ship, smile: Smile, sad: Frown,
  snowflake: Snowflake, star: Star, target: Target, tent: Tent, thermometer: Thermometer, train: TrainFront, trophy: Trophy,
  umbrella: Umbrella, users: Users, warning: TriangleAlert, wifi: Wifi, zap: Zap,
};

const Glyph = ({ name, size, color, y = 0 }: { name: string; size: number; color: string; y?: number }) => {
  const Icon = icons[name];
  return Icon ? <Icon x={-size / 2} y={y - size / 2} width={size} height={size} color={color} strokeWidth={2.2} /> : null;
};

type XY = [number, number];
type Pose = { head: XY; neck: XY; hip: XY; arms: [XY, XY][]; legs: [XY, XY][] };
const poses: Record<string, Pose> = {
  stand: { head: [0, -76], neck: [0, -34], hip: [0, 16], arms: [[[-31, -8], [-33, 22]], [[31, -8], [33, 22]]], legs: [[[-13, 54], [-14, 90]], [[13, 54], [14, 90]]] },
  walk: { head: [6, -76], neck: [2, -34], hip: [-2, 16], arms: [[[-26, -10], [-34, 16]], [[28, -12], [44, 6]]], legs: [[[-14, 52], [-36, 88]], [[20, 48], [26, 90]]] },
  sit: { head: [-8, -66], neck: [-14, -24], hip: [-16, 30], arms: [[[-2, 6], [22, 20]], [[6, 2], [30, 16]]], legs: [[[26, 34], [26, 90]], [[36, 34], [40, 90]]] },
  cheer: { head: [0, -70], neck: [0, -30], hip: [0, 18], arms: [[[-34, -48], [-46, -86]], [[34, -48], [46, -86]]], legs: [[[-16, 54], [-22, 90]], [[16, 54], [22, 90]]] },
  slump: { head: [20, -58], neck: [4, -26], hip: [-4, 20], arms: [[[2, 8], [16, 34]], [[16, 6], [28, 32]]], legs: [[[-13, 56], [-14, 90]], [[8, 56], [8, 90]]] },
  reach: { head: [2, -76], neck: [0, -34], hip: [0, 16], arms: [[[-28, -8], [-30, 22]], [[28, -36], [56, -46]]], legs: [[[-13, 54], [-16, 90]], [[14, 54], [18, 90]]] },
  think: { head: [4, -76], neck: [0, -34], hip: [0, 16], arms: [[[-26, -4], [8, 0]], [[34, -10], [20, -48]]], legs: [[[-13, 54], [-14, 90]], [[13, 54], [14, 90]]] },
};

const Person = ({ part, color, dark, stride }: { part: Part; color: string; dark: string; stride: number }) => {
  const pose = poses[part.pose ?? "stand"] ?? poses.stand!;
  const limb = (from: XY, [mid, end]: [XY, XY], swing = 0) =>
    `M${from} Q${mid[0] + swing * 0.5},${mid[1]} ${end[0] + swing},${end[1]}`;
  return (
    <g transform={part.faces === "left" ? "scale(-1 1)" : undefined} fill="none" strokeLinecap="round" strokeLinejoin="round">
      {part.pose === "sit" && <rect x={-44} y={46} width={58} height={54} rx={10} fill={palette.grey} />}
      {pose.legs.map((leg, i) => <path key={i} d={limb([pose.hip[0] + (i ? 9 : -9), pose.hip[1]], leg, (i ? -1 : 1) * stride * 26)} stroke={dark} strokeWidth={19} />)}
      <path d={limb([pose.neck[0] - 14, pose.neck[1] + 4], pose.arms[0]!, -stride * 14)} stroke={color} strokeWidth={15} />
      <path d={`M${pose.neck} L${pose.hip}`} stroke={color} strokeWidth={46} />
      <path d={limb([pose.neck[0] + 14, pose.neck[1] + 4], pose.arms[1]!, stride * 14)} stroke={color} strokeWidth={15} />
      <circle cx={pose.head[0]} cy={pose.head[1]} r={22} fill={dark} />
    </g>
  );
};

const Brain = ({ color }: { color: string }) => (
  <g>
    <path d="M-8,72 C-40,84 -66,66 -68,46 C-96,38 -104,6 -86,-12 C-92,-42 -66,-64 -44,-60 C-30,-82 -4,-80 4,-66 C22,-84 54,-76 60,-54 C86,-50 100,-22 88,-2 C102,20 88,48 64,50 C54,72 26,78 12,66 Z" fill={color} />
    <g fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={7} strokeLinecap="round">
      <path d="M2,-62 C-10,-30 14,-8 2,20 C-6,40 6,52 4,64" /><path d="M-62,-26 C-44,-34 -30,-22 -34,-4" /><path d="M-70,24 C-54,10 -36,16 -30,34" />
      <path d="M62,-26 C44,-36 30,-24 36,-6" /><path d="M66,24 C52,8 34,16 32,34" />
    </g>
  </g>
);

const wave = (width: number, y: number, amp: number, length: number, phase: number) => {
  let d = "";
  for (let x = -width / 2; x <= width / 2 + 0.1; x += 4) d += `${d ? "L" : "M"}${x},${(y + Math.sin((x / length) * 2 * Math.PI + phase) * amp).toFixed(1)}`;
  return d;
};

export type PartState = { t: number; scatter: number; moving: boolean; background: Background; level: number };

/** Draws a part inside a box whose longest side is 200, with its centre at 0,0. */
export function PartPicture({ part, state }: { part: Part; state: PartState }): ReactNode {
  const { t, background } = state;
  // Blue parts on the blue sky get a stronger blue, so a person keeps the same clothes in every scene.
  const color = part.color === "blue" && background === "sky" ? "#1F5EFF" : visible(part.color, background);
  const dark = background === "night" ? "#FFFFFF" : palette.navy;
  const paper = background === "night" ? "#25335A" : "#FFFFFF";

  switch (part.type) {
    case "person":
      return <Person part={part} color={color} dark={dark} stride={state.moving ? Math.sin(t * 9) : 0} />;
    case "head":
      return (
        <path transform={part.faces === "left" ? "scale(-1 1)" : undefined} fill={color}
          d="M-46,98 C-42,72 -48,58 -60,40 C-98,-14 -72,-98 6,-98 C58,-98 78,-62 74,-28 C74,-20 86,-4 85,4 C84,11 74,11 73,14 C71,20 76,26 73,32 C70,37 71,40 70,48 C68,62 52,62 34,60 C32,72 34,86 40,98 Z" />
      );
    case "brain":
      return <Brain color={color} />;
    case "heart":
      return <path fill={color} d="M0,88 C-34,60 -98,20 -98,-34 C-98,-70 -72,-88 -48,-88 C-26,-88 -8,-76 0,-56 C8,-76 26,-88 48,-88 C72,-88 98,-70 98,-34 C98,20 34,60 0,88 Z" />;
    case "sun":
      return (
        <g transform={`rotate(${t * 6})`} stroke={color} strokeWidth={9} strokeLinecap="round">
          {Array.from({ length: 12 }, (_, i) => <line key={i} y1={-79} y2={-95} transform={`rotate(${i * 30})`} />)}
          <circle r={62} fill={color} stroke="none" />
        </g>
      );
    case "moon":
      return <path fill={color} d="M30,-94 A98,98 0 1 0 92,40 A80,80 0 0 1 30,-94 Z" />;
    case "cloud":
      return <path fill={color} d="M-62,56 A38,38 0 0 1 -66,-18 A50,50 0 0 1 24,-40 A42,42 0 0 1 78,-10 A34,34 0 0 1 66,56 Z" />;
    case "tree":
      return (
        <g>
          <rect x={-9} y={20} width={18} height={80} rx={6} fill="#8A5A3C" />
          <circle cx={-26} cy={-4} r={42} fill={color} /><circle cx={26} cy={-4} r={42} fill={color} /><circle cy={-50} r={48} fill={color} />
        </g>
      );
    case "plant":
      return (
        <g transform={`rotate(${Math.sin(t * 1.6) * 1.5} 0 100)`}>
          <path d="M0,100 C-4,50 4,10 0,-50" stroke={color} strokeWidth={11} strokeLinecap="round" fill="none" />
          <path d="M0,-44 C-34,-50 -34,-84 0,-98 C34,-84 34,-50 0,-44 Z" fill={color} />
          <path d="M0,30 C-14,-2 -40,-8 -58,-4 C-54,24 -28,38 0,30 Z" fill={color} /><path d="M0,0 C12,-32 38,-40 58,-36 C54,-6 28,8 0,0 Z" fill={color} />
        </g>
      );
    case "mountain":
      return (
        <g strokeLinejoin="round">
          <path d="M10,70 L56,-22 L100,70 Z" fill={color} opacity={0.6} /><path d="M-100,70 L-22,-70 L56,70 Z" fill={color} />
          <path d="M-22,-70 L-46,-27 L-32,-34 L-20,-22 L-8,-34 L3,-25 Z" fill="#fff" />
        </g>
      );
    case "house":
      return (
        <g>
          <rect x={-72} y={-14} width={144} height={104} rx={8} fill={paper} stroke={color} strokeWidth={9} />
          <path d="M-96,-6 L0,-84 L96,-6 Z" fill={color} stroke={color} strokeWidth={8} strokeLinejoin="round" />
          <rect x={-18} y={34} width={36} height={56} rx={5} fill={color} />
          <rect x={-56} y={16} width={26} height={26} rx={5} fill={palette.yellow} /><rect x={30} y={16} width={26} height={26} rx={5} fill={palette.yellow} />
        </g>
      );
    case "city":
      return (
        <g>
          {[[-100, -10, 46, 0.7], [-48, -80, 50, 1], [8, -40, 42, 0.8], [56, -62, 44, 0.65]].map(([x, y, w, o], i) => (
            <g key={i}>
              <rect x={x} y={y} width={w} height={80 - y!} rx={6} fill={color} opacity={o} />
              {Array.from({ length: Math.floor((66 - y!) / 26) }, (_, row) => [0, 1].map((col) => (
                <rect key={`${row}${col}`} x={x! + 9 + col * (w! - 28)} y={y! + 12 + row * 26} width={10} height={12} rx={2} fill={random(`w${i}${row}${col}`) > 0.35 ? palette.yellow : "#fff"} opacity={0.9} />
              )))}
            </g>
          ))}
        </g>
      );
    case "globe": {
      const clip = `globe-${part.id}`;
      return (
        <g>
          <clipPath id={clip}><circle r={96} /></clipPath>
          <circle r={96} fill={part.color === "green" ? palette.blue : color} />
          <g clipPath={`url(#${clip})`} fill={part.color === "green" ? palette.green : "#3FCF8E"}>
            <path d="M-70,-80 C-30,-92 -2,-70 -14,-48 C-22,-34 -40,-36 -44,-16 C-48,2 -80,2 -100,-20 Z" />
            <path d="M-46,14 C-22,4 4,18 0,42 C-4,66 -22,70 -26,98 C-46,86 -62,40 -46,14 Z" />
            <path d="M30,-72 C58,-84 92,-60 104,-20 C92,-4 70,-18 62,0 C56,20 74,30 62,52 C44,60 34,30 30,8 C8,2 10,-22 28,-32 C40,-40 18,-60 30,-72 Z" />
          </g>
          <path d="M-60,-62 A86,86 0 0 1 -14,-86" stroke="#fff" strokeOpacity={0.45} strokeWidth={8} strokeLinecap="round" fill="none" />
        </g>
      );
    }
    case "water":
      return (
        <g fill="none" stroke={color} strokeWidth={10} strokeLinecap="round">
          {[-22, 0, 22].map((y, i) => <path key={y} d={wave(188, y, 7, 62, t * 2.4 + i)} opacity={1 - i * 0.25} />)}
        </g>
      );
    case "particles":
      return (
        <g fill={color}>
          {Array.from({ length: 18 }, (_, i) => {
            const angle = i * 2.4, reach = 18 + 70 * Math.sqrt((i + 0.5) / 18);
            const spread = 1 + state.scatter * (0.9 + random(`s${i}`));
            return <circle key={i} cx={Math.cos(angle) * reach * spread + Math.sin(t * 1.7 + i) * 3} cy={Math.sin(angle) * reach * spread + Math.cos(t * 1.5 + i) * 3} r={6 + random(`r${i}`) * 5} opacity={1 - state.scatter * 0.45} />;
          })}
        </g>
      );
    case "icon":
      return (
        <g>
          <circle r={98} fill={paper} />
          <Glyph name={part.icon ?? "star"} size={112} color={background === "night" ? palette[part.color === "navy" ? "white" : part.color] : visible(part.color === "white" ? "navy" : part.color, "light")} />
        </g>
      );
    case "bubble":
      return (
        <g>
          <path d="M-70,-78 H70 A28,28 0 0 1 98,-50 V18 A28,28 0 0 1 70,46 H-14 L-46,78 L-44,46 H-70 A28,28 0 0 1 -98,18 V-50 A28,28 0 0 1 -70,-78 Z" fill={paper} />
          {part.icon ? <Glyph name={part.icon} size={86} y={-16} color={part.color === "white" ? dark : palette[part.color]} />
            : <text y={-4} fontSize={Math.min(44, 300 / Math.max(1, part.text?.length ?? 1))} fontWeight={700} textAnchor="middle" fill={dark}>{part.text}</text>}
        </g>
      );
    case "ring":
      return <circle r={92} fill={color} fillOpacity={0.12} stroke={color} strokeWidth={10} />;
    case "jar":
      return (
        <g>
          <clipPath id={`jar-${part.id}`}><rect x={-70} y={96 - 166 * state.level} width={140} height={170} /></clipPath>
          <path d="M-62,-70 V74 A22,22 0 0 0 -40,96 H40 A22,22 0 0 0 62,74 V-70 Z" fill={color} fillOpacity={0.85} clipPath={`url(#jar-${part.id})`} />
          <path d="M-70,-94 V74 A24,24 0 0 0 -46,98 H46 A24,24 0 0 0 70,74 V-94" fill="none" stroke={dark} strokeWidth={9} strokeLinecap="round" />
        </g>
      );
    case "gear":
      return (
        <g transform={`rotate(${t * 14})`} fill={color}>
          {Array.from({ length: 8 }, (_, i) => <rect key={i} x={-17} y={-98} width={34} height={40} rx={7} transform={`rotate(${i * 45})`} />)}
          <path fillRule="evenodd" d="M0,-72 A72,72 0 1 1 0,72 A72,72 0 1 1 0,-72 Z M0,-28 A28,28 0 1 0 0,28 A28,28 0 1 0 0,-28 Z" />
        </g>
      );
    case "stairs":
      return <path d="M-98,80 V42 H-50 V2 H0 V-38 H50 V-78 H98 V80 Z" fill={color} strokeLinejoin="round" stroke={color} strokeWidth={4} />;
    case "bars":
      return <g fill={color}>{[34, 62, 100, 152].map((h, i) => <rect key={h} x={-94 + i * 50} y={78 - h} width={38} height={h} rx={8} opacity={0.55 + i * 0.15} />)}</g>;
    case "clock":
      return (
        <g strokeLinecap="round">
          <circle r={90} fill={paper} stroke={color} strokeWidth={13} />
          {[0, 90, 180, 270].map((a) => <line key={a} y1={-70} y2={-60} stroke={color} strokeWidth={8} transform={`rotate(${a})`} />)}
          <line y2={-54} stroke={dark} strokeWidth={9} transform={`rotate(${t * 90})`} /><line y2={-36} stroke={dark} strokeWidth={11} transform={`rotate(${60 + t * 7.5})`} />
          <circle r={9} fill={dark} />
        </g>
      );
    case "signal":
      return (
        <g fill="none" stroke={color} strokeWidth={8}>
          {[0, 1, 2].map((i) => { const p = (t * 0.45 + i / 3) % 1; return <circle key={i} r={14 + p * 80} opacity={(1 - p) * 0.9} />; })}
          <circle r={14} fill={color} stroke="none" />
        </g>
      );
    case "scales":
      return (
        <g stroke={color} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M0,-80 V80 M-40,84 H40" />
          <g transform={`rotate(${Math.sin(t * 1.3) * 5} 0 -62)`}>
            <path d="M-72,-62 H72 M-72,-62 L-94,8 M-72,-62 L-50,8 M72,-62 L94,8 M72,-62 L50,8" strokeWidth={7} />
            <path d="M-98,8 H-46 A26,26 0 0 1 -98,8 Z M98,8 H46 A26,26 0 0 0 98,8 Z" fill={color} />
          </g>
        </g>
      );
    default:
      return null;
  }
}

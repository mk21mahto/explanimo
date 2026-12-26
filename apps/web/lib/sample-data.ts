// Sample data for the screens. The database replaces this file in the Foundation step.

export type Status = "idea" | "storyboard" | "creating" | "ready" | "posted" | "needs_attention";
export type Art =
  | "headphones" | "wave" | "microphone" | "opposite" | "flat" | "voice" | "quiet"
  | "sun" | "bars" | "shield" | "moon" | "scale" | "plane" | "blank";

export type Scene = {
  id: string;
  title: string;
  narration: string;
  moves: string;
  seconds: number;
  art: Art;
  /** A fact the user should check before the video is made. */
  claimOpen?: boolean;
};

export type Angle = { title: string; hook: string; point: string; seconds: number };

export type Video = {
  id: string;
  title: string;
  topic: string;
  status: Status;
  when: string;
  angles: Angle[];
  scenes: Scene[];
  caption: string;
  hashtags: string;
};

export const statusNames: Record<Status, string> = {
  idea: "Idea",
  storyboard: "Storyboard",
  creating: "Creating",
  ready: "Ready",
  posted: "Posted",
  needs_attention: "Needs attention",
};

type Row = [title: string, narration: string, moves: string, seconds: number, art: Art];
const toScenes = (rows: Row[]): Scene[] =>
  rows.map(([title, narration, moves, seconds, art], i) => ({ id: `s${i + 1}`, title, narration, moves, seconds, art }));

type AngleRow = [title: string, hook: string, point: string, seconds: number];
const toAngles = (rows: AngleRow[]): Angle[] => rows.map(([title, hook, point, seconds]) => ({ title, hook, point, seconds }));

/** The video that the "New video" flow makes. */
export const headphones: Video = {
  id: "headphones",
  title: "Silence made from sound",
  topic: "How do noise-cancelling headphones work?",
  status: "storyboard",
  when: "just now",
  angles: toAngles([
    ["Silence made from sound", "What if you could erase noise with more noise?", "Two opposite sound waves cancel out", 60],
    ["A tiny ear in your headphones", "Your headphones are listening too.", "A microphone hears the noise first", 30],
    ["Why voices still get through", "Planes go quiet, but people do not.", "Steady sounds are easier to cancel", 60],
  ]),
  scenes: toScenes([
    ["More noise = silence?", "What if you could erase noise by adding more noise?", "Headphones appear while a second wave slides inward", 6, "headphones"],
    ["Sound is a wave", "Sound is a wave. It pushes air forward and back, again and again.", "Air dots pulse back and forth in rhythm with the curve", 8, "wave"],
    ["Microphones listen first", "Tiny microphones hear the wave before it reaches your ear.", "Arrows trace incoming sound to the outer mic dot", 8, "microphone"],
    ["The opposite wave", "The headphones play the exact opposite wave.", "Inverted curve mirrors every peak and trough", 9, "opposite"],
    ["Waves meet and flatten", "When both waves meet, they cancel each other out.", "Both waves slide together and flatten into a straight line", 8, "flat"],
    ["Why voices still get through", "Steady sounds are easy to cancel. Voices change too fast.", "Jagged voice wave passes through the flat line", 9, "voice"],
    ["Quiet, made from sound", "So the quiet you hear is really made from sound.", "Headphones settle into a calm, steady line", 10, "quiet"],
  ]).map((scene) => (scene.id === "s3" ? { ...scene, claimOpen: true } : scene)),
  caption: "What if you could erase noise by adding more noise? Your headphones do it every day. Save this for your next flight.",
  hashtags: "#science #physics #sound #learn",
};

export const instagramName = "@explanimo.videos";

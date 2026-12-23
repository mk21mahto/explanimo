// Sample data for the screens. The database replaces this file in the Foundation step.
import type { StaticImageData } from "next/image";
import dream from "@/assets/dream.webp";
import inflation from "@/assets/inflation.webp";
import interest from "@/assets/interest.webp";
import planes from "@/assets/planes.webp";
import sky from "@/assets/sky.webp";
import vaccines from "@/assets/vaccines.webp";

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
  picture?: StaticImageData;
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

export const sampleVideos: Video[] = [
  {
    id: "sky",
    title: "Why is the sky blue?",
    topic: "Why is the sky blue?",
    status: "posted",
    when: "2 hours ago",
    picture: sky,
    angles: toAngles([
      ["Why is the sky blue?", "Sunlight looks white, but it hides every color.", "Air scatters blue light the most", 60],
      ["The color that bounces", "Blue light never travels straight.", "Short waves scatter more than long ones", 30],
      ["Why sunsets turn red", "The same air paints two different skies.", "A longer path removes the blue", 60],
    ]),
    scenes: toScenes([
      ["Sunlight hides colors", "Sunlight looks white, but it is a mix of every color.", "The sun appears and splits into colors", 14, "sun"],
      ["Light meets air", "On its way down, the light bumps into tiny bits of air.", "Waves move through a field of dots", 15, "wave"],
      ["Blue bounces most", "Blue light bounces in every direction, far more than red.", "Blue waves scatter while red ones pass", 15, "opposite"],
      ["Blue from everywhere", "So wherever you look, some blue light reaches your eye.", "The background fills with blue", 14, "sun"],
    ]),
    caption: "Sunlight is white, so why is the sky blue? Save this for the next clear day.",
    hashtags: "#science #sky #light #learn",
  },
  {
    id: "interest",
    title: "How does compound interest work?",
    topic: "How does compound interest work?",
    status: "ready",
    when: "yesterday",
    picture: interest,
    angles: toAngles([
      ["How does compound interest work?", "Your money can earn money of its own.", "Interest is paid on earlier interest", 90],
      ["The slow start", "For years, almost nothing seems to happen.", "Growth speeds up with time", 60],
      ["Ten years earlier", "Starting early beats saving more.", "Time matters more than the amount", 60],
    ]),
    scenes: toScenes([
      ["Money that grows", "Put 100 dollars away, and it starts to earn a little extra.", "One coin drops and a bar appears", 18, "bars"],
      ["Interest on interest", "Next year, you earn on the 100 dollars and on the extra.", "A second bar grows from the first", 18, "bars"],
      ["The curve bends", "Each year adds a bit more than the year before.", "A line follows the bars and bends upward", 18, "wave"],
      ["Time does the work", "The longer you wait, the faster it grows.", "The last bar rises past the others", 18, "bars"],
    ]),
    caption: "Your money can earn money of its own. Save this before your next payday.",
    hashtags: "#money #saving #math #learn",
  },
  {
    id: "vaccines",
    title: "How do vaccines work?",
    topic: "How do vaccines work?",
    status: "storyboard",
    when: "3 days ago",
    picture: vaccines,
    angles: toAngles([
      ["How do vaccines work?", "Your body can practice before the real fight.", "A safe piece trains the immune system", 60],
      ["A wanted poster", "Your cells need to know who to look for.", "Memory cells remember the shape", 30],
      ["Why some need a second dose", "One lesson is not always enough.", "Repeating makes the memory stronger", 60],
    ]),
    scenes: toScenes([
      ["A practice fight", "A vaccine lets your body practice before the real fight.", "A shield appears and pulses once", 16, "shield"],
      ["A harmless piece", "It shows your body a harmless piece of the germ.", "A small dot moves toward the shield", 16, "microphone"],
      ["Cells that remember", "Your body learns the shape, and some cells remember it.", "Dots gather and lock into place", 17, "shield"],
      ["Ready next time", "If the real germ arrives, your body reacts much faster.", "The shield grows and the germ fades", 16, "shield"],
    ]),
    caption: "Your body can practice before the real fight. Save this one for later.",
    hashtags: "#science #health #biology #learn",
  },
  {
    id: "dream",
    title: "Why do we dream?",
    topic: "Why do we dream?",
    status: "creating",
    when: "just now",
    picture: dream,
    angles: toAngles([
      ["Why do we dream?", "Your brain does not switch off at night.", "Sleep helps sort memories", 60],
      ["The night shift", "Something is busy while you sleep.", "The brain replays the day", 30],
      ["Why dreams fade", "Most dreams are gone by breakfast.", "The brain rarely stores them", 60],
    ]),
    scenes: toScenes([
      ["A busy night", "When you sleep, your brain stays surprisingly busy.", "The moon rises over a flat line", 11, "moon"],
      ["Sorting the day", "It seems to replay the day and sort what matters.", "Waves pass below the moon", 11, "wave"],
      ["Stories appear", "Along the way, the pieces can mix into strange stories.", "Two waves cross and tangle", 12, "opposite"],
      ["Still a mystery", "Why exactly we dream is still an open question.", "The moon fades into the background", 11, "moon"],
    ]),
    caption: "Your brain does not switch off at night. Save this for bedtime.",
    hashtags: "#science #sleep #brain #learn",
  },
  {
    id: "inflation",
    title: "What is inflation?",
    topic: "What is inflation?",
    status: "posted",
    when: "5 days ago",
    picture: inflation,
    angles: toAngles([
      ["What is inflation?", "The same coin buys a little less each year.", "Prices rise, so money buys less", 90],
      ["The shrinking basket", "Your shopping basket is getting lighter.", "The same money fills less of it", 60],
      ["Who sets the speed?", "Someone is watching the prices.", "Central banks try to slow them", 60],
    ]),
    scenes: toScenes([
      ["The same coin", "Ten dollars today will not buy as much in ten years.", "A coin lands on one side of a scale", 20, "scale"],
      ["Prices creep up", "Inflation means that most prices rise over time.", "Bars grow one after another", 20, "bars"],
      ["Why it happens", "It can happen when many people want the same few things.", "The scale tips to one side", 20, "scale"],
      ["Keeping it slow", "A little is normal. Central banks try to keep it slow.", "The scale returns to balance", 20, "scale"],
    ]),
    caption: "The same coin buys a little less each year. Save this for your next shopping trip.",
    hashtags: "#money #economy #prices #learn",
  },
  {
    id: "planes",
    title: "How do planes fly?",
    topic: "How do planes fly?",
    status: "idea",
    when: "1 week ago",
    picture: planes,
    angles: toAngles([
      ["How do planes fly?", "Something this heavy should not float.", "Wings push air down, and air pushes back", 60],
      ["A hand out of the window", "You have already felt lift yourself.", "Tilting your hand pushes it up", 30],
      ["Four forces", "Every flight is a tug of war.", "Lift, weight, thrust and drag", 60],
    ]),
    scenes: toScenes([
      ["Too heavy to float", "A plane weighs far more than the air around it.", "A plane appears over a flat line", 13, "plane"],
      ["Engines push forward", "The engines push it forward, so air rushes over the wings.", "Lines stream past the plane", 13, "wave"],
      ["Wings push air down", "The wings push air down, and the air pushes back up.", "Arrows point down, then the plane rises", 13, "plane"],
      ["Lift wins", "When that push beats the weight, the plane climbs.", "The plane rises out of the frame", 13, "plane"],
    ]),
    caption: "Something this heavy should not float. Save this for your next flight.",
    hashtags: "#science #planes #physics #learn",
  },
];

export const sampleBin = [
  { id: "magnets", title: "How do magnets work?", daysLeft: 24 },
  { id: "black-hole", title: "What is a black hole?", daysLeft: 11 },
];

export const instagramName = "@explanimo.videos";

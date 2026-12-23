import type { Art, Scene } from "@/lib/sample-data";

const ink = { fill: "none", stroke: "var(--color-ink)", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const blue = { ...ink, stroke: "var(--color-brand)" } as const;
const soft = { ...ink, stroke: "#94a3b8" } as const;

const band = (
  <>
    <path {...ink} d="M50 68C50 24 110 24 110 68" />
    <rect x="43" y="64" width="13" height="24" rx="6" fill="var(--color-ink)" />
    <rect x="104" y="64" width="13" height="24" rx="6" fill="var(--color-ink)" />
  </>
);

const drawings: Record<Art, React.ReactNode> = {
  headphones: <>{band}<path {...blue} d="M14 76q9-18 18 0t18 0" /><path {...soft} d="M110 76q9 18 18 0t18 0" /></>,
  wave: <path {...blue} d="M10 60q17.5-50 35 0t35 0 35 0 35 0" />,
  microphone: <>{band}<circle cx="43" cy="74" r="6" fill="var(--color-brand)" /><path {...blue} d="M8 74h24m-7-6 7 6-7 6M10 46l20 16m-9-1 9 1-2-9" /></>,
  opposite: <><path {...ink} d="M10 60q35-60 70 0t70 0" /><path {...blue} d="M10 60q35 60 70 0t70 0" /></>,
  flat: <><path {...soft} strokeDasharray="1 7" d="M10 60q35-60 70 0t70 0M10 60q35 60 70 0t70 0" /><path {...blue} d="M10 60h140" /></>,
  voice: <path {...blue} d="M10 60h16l12-34 16 68 16-76 16 80 14-58 10 20h40" />,
  quiet: <>{band}<path {...blue} d="M62 76h36" /></>,
  sun: <><circle cx="80" cy="60" r="20" fill="var(--color-brand)" /><path {...ink} d="M80 18v10M80 92v10M38 60h10M112 60h10M50 30l7 7M103 83l7 7M110 30l-7 7M57 83l-7 7" /></>,
  bars: <><path {...ink} d="M24 98h112" /><path {...blue} strokeWidth={12} strokeLinecap="butt" d="M40 97V82M64 97V72M88 97V54M112 97V26" /></>,
  shield: <><path {...ink} d="M80 18l34 12v28c0 22-14 36-34 44-20-8-34-22-34-44V30z" /><path {...blue} d="M66 60l10 11 20-22" /></>,
  moon: <><path d="M92 22a38 38 0 1 0 24 58A32 32 0 0 1 92 22z" fill="var(--color-brand)" /><path {...soft} d="M116 34v8m-4-4h8M130 56v6m-3-3h6" /></>,
  scale: <><path {...ink} d="M80 28v66M58 98h44M34 40h92M22 66l12-26 12 26M114 66l12-26 12 26" /><path {...blue} d="M20 66q14 14 28 0M112 66q14 14 28 0" /></>,
  plane: <><path {...ink} d="M18 66l100-8q18-1 22 6-6 8-22 8l-80 2zM70 62 52 38h10l30 22M72 74 56 96h10l28-24" /><path {...blue} d="M14 104h50M82 104h60" /></>,
  blank: <rect {...soft} strokeDasharray="4 7" x="40" y="26" width="80" height="68" rx="8" />,
};

export function SceneArt({ art, className = "", tiny }: { art: Art; className?: string; tiny?: boolean }) {
  // Tiny pictures need thicker lines.
  const lines = tiny ? "[&_path:not([stroke-width='12'])]:[stroke-width:5]" : "";
  return <svg viewBox="0 0 160 120" aria-hidden className={`${lines} ${className}`}>{drawings[art]}</svg>;
}

/** One vertical video frame. `word` is the caption word being spoken. */
export function SceneFrame({ scene, word, captions = true, className = "" }: { scene: Scene; word?: number; captions?: boolean; className?: string }) {
  const words = scene.narration.split(" ");
  // A still picture highlights the longest word.
  const spoken = word ?? words.indexOf(words.reduce((a, b) => (b.length > a.length ? b : a)));
  return (
    <div className={`@container aspect-[9/16] rounded-[10px] border border-line bg-field ${className}`}>
      <div className="flex h-full flex-col items-center justify-between px-[8cqw] py-[15cqw] text-center">
        <p className="font-display text-[6cqw] font-medium">{scene.title}</p>
        <SceneArt art={scene.art} className="w-[62cqw]" />
        <p className="min-h-[14cqw] text-[5.2cqw] leading-snug">
          {captions && words.map((text, i) => (
            <span key={i}>
              {i > 0 && " "}
              <span className={i === spoken ? "font-medium text-brand underline decoration-slate-400 underline-offset-4" : ""}>{text}</span>
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}

"use client";

import { Pause, Play } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useStudio, useVideo } from "@/lib/studio";
import { clock, sceneAt, startTimes, totalSeconds } from "@/lib/video";
import { ChatBox } from "./chat-box";
import { SceneFrame } from "./scene-frame";
import { Button, Toggle } from "./ui";
import { VideoHeader } from "./video-header";

const sampleChange = {
  request: "Use a different color for the opposite wave in scene 4",
  plan: "Scene 4: the opposite wave becomes ink blue. Voice and other scenes stay the same.",
};

export function Review({ id, show }: { id: string; show?: string | string[] }) {
  const router = useRouter();
  const { update, notify } = useStudio();
  const video = useVideo(id);
  const { scenes } = video;
  const total = totalSeconds(scenes);
  const starts = startTimes(scenes);

  const [second, setSecond] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [change, setChange] = useState(show === "change" ? sampleChange : undefined);
  const [versions, setVersions] = useState([
    { number: 2, when: "just now" },
    { number: 1, when: "20 minutes ago" },
  ]);
  const [current, setCurrent] = useState(2);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setSecond((now) => Math.min(now + 0.1, total)), 100);
    return () => clearInterval(timer);
  }, [playing, total]);
  const running = playing && second < total;

  const index = sceneAt(scenes, second);
  const scene = scenes[index];
  const words = scene?.narration.split(" ").length ?? 0;
  const word = scene ? Math.min(words - 1, Math.floor(((second - (starts[index] ?? 0)) / scene.seconds) * words)) : 0;

  function makeChange() {
    const number = Math.max(...versions.map((version) => version.number)) + 1;
    setVersions([{ number, when: "just now" }, ...versions]);
    setCurrent(number);
    setChange(undefined);
    notify(`Version ${number} is a sample. AI changes to the picture come later.`);
  }

  return (
    <>
      <VideoHeader video={{ ...video, status: "ready" }} step="Video" />
      <div className="mt-10 flex flex-1 gap-8">
        <div className="w-[207px] shrink-0 text-[13px]">
          <h2 className="mb-4 font-sans tracking-normal text-muted">Scenes</h2>
          <ol className="flex flex-col gap-1">
            {scenes.map((item, i) => (
              <li key={item.id}>
                <button type="button" aria-current={i === index ? "true" : undefined} onClick={() => setSecond(starts[i] ?? 0)}
                  className={`flex w-full justify-between gap-2 rounded-md border-l-2 px-3 py-[5px] text-left ${i === index ? "border-brand bg-field font-medium" : "border-transparent text-muted hover:bg-field"}`}>
                  <span className="truncate">{i + 1}. {item.title}</span>{clock(starts[i] ?? 0)}
                </button>
              </li>
            ))}
          </ol>
        </div>

        <div className="m-auto w-[276px] shrink-0">
          {scene && <SceneFrame scene={scene} word={word} captions={captions} />}
          <div className="mt-5 flex items-center gap-3.5 text-[13px] text-muted">
            <button type="button" aria-label={running ? "Pause" : "Play"}
              onClick={() => { if (second >= total) setSecond(0); setPlaying(!running); }}
              className="grid size-8 shrink-0 place-items-center rounded-full bg-field text-ink hover:bg-line">
              {running ? <Pause size={13} /> : <Play size={13} />}
            </button>
            <input type="range" min={0} max={total} step={0.1} value={second} aria-label="Position in the video"
              onChange={(event) => setSecond(Number(event.target.value))} className="h-1 min-w-0 flex-1 accent-brand" />
            <span className="whitespace-nowrap tabular-nums">{clock(second)} / {clock(total)}</span>
          </div>
        </div>

        <aside className="flex w-[276px] shrink-0 flex-col border-l border-line pl-7">
          <h2 className="mb-4 text-base">Change something</h2>
          {change ? (
            <>
              <p className="ml-5 rounded-lg bg-field px-3.5 py-2 leading-relaxed">{change.request}</p>
              <div className="mt-5 rounded-lg border border-slate-300 p-3.5">
                <p className="leading-relaxed">{change.plan}</p>
                <div className="mt-3 flex items-center gap-5">
                  <Button small onClick={makeChange}>Make this change</Button>
                  <Button look="link" className="!text-muted" onClick={() => setChange(undefined)}>Dismiss</Button>
                </div>
              </div>
            </>
          ) : (
            <ChatBox placeholder="Tell Explanimo what to change"
              onSend={(request) => setChange({ request, plan: "This is a sample answer. Explanimo will describe the exact change here, and which scenes stay the same." })} />
          )}
          <hr className="my-5 border-line" />
          <div className="flex items-center justify-between">Captions on the video <Toggle on={captions} onChange={setCaptions} label="Captions on the video" /></div>
          <hr className="my-5 border-line" />
          <h3 className="mb-3 font-sans text-[13px] tracking-normal">Earlier versions</h3>
          <ul className="flex flex-col gap-2 text-[13px]">
            {versions.map(({ number, when }) => (
              <li key={number} className="flex justify-between">
                {number === current ? `Version ${number}, current` : (
                  <>
                    <span className="text-muted">Version {number}, {when}</span>
                    <Button look="link" onClick={() => setCurrent(number)}>Restore</Button>
                  </>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-auto flex flex-col gap-2 pt-8">
            <Button look={change ? "plain" : "main"} onClick={() => { update(video.id, { status: "ready" }); router.push(`/videos/${video.id}/publish`); }}>Approve</Button>
            <Button look="plain" small onClick={() => notify("There is no video file yet. Downloads come with the video step.")}>Download</Button>
          </div>
        </aside>
      </div>
    </>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { instagramName, type Video } from "@/lib/sample-data";
import { useStudio, useVideo } from "@/lib/studio";
import { SceneArt, SceneFrame } from "./scene-frame";
import { Bar, Button, ButtonLink, Dot, Toggle } from "./ui";
import { VideoHeader } from "./video-header";

type Stage = "edit" | "posting" | "posted" | "unclear";
const stages: readonly unknown[] = ["posting", "posted", "unclear"];

export function Publish({ id, show }: { id: string; show?: string | string[] }) {
  const { update } = useStudio();
  const video = useVideo(id);
  const [stage, setStage] = useState<Stage>(stages.includes(show) ? (show as Stage) : "edit");

  const finish = () => {
    update(video.id, { status: "posted", when: "just now" });
    setStage("posted");
  };

  return (
    <>
      <VideoHeader video={video} step="Post" />
      {stage === "edit" && <Editor video={video} notConnected={show === "not-connected"} onPost={() => setStage("posting")} />}
      {stage === "posting" && <Posting video={video} onDone={finish} />}
      {stage === "posted" && <Posted video={video} />}
      {stage === "unclear" && (
        <div className="m-auto max-w-[500px] py-10 text-center">
          <h2 className="mx-auto max-w-80 text-[32px] lg:text-[42px] leading-[1.15]">We are not sure this was posted</h2>
          <p className="mt-4 leading-relaxed text-muted">Instagram did not give a clear answer. Please look at your profile, so nothing is posted twice.</p>
          <InstagramLink look="link" className="my-8">Open my Instagram profile</InstagramLink>
          <div className="flex justify-center gap-3.5 max-sm:mx-auto max-sm:w-max max-sm:flex-col">
            <Button look="plain" onClick={finish}>Yes, it is there</Button>
            <Button look="plain" onClick={() => { update(video.id, { status: "ready" }); setStage("edit"); }}>No, it is not there</Button>
          </div>
        </div>
      )}
    </>
  );
}

function InstagramLink(props: React.ComponentProps<typeof Button>) {
  const { notify } = useStudio();
  return <Button {...props} onClick={() => notify("Instagram is not connected for real yet. That is the last building step.")} />;
}

function Download({ look = "plain" }: { look?: "plain" | "link" }) {
  const { notify } = useStudio();
  return (
    <Button look={look} className={look === "link" ? "!text-muted" : ""}
      onClick={() => notify("There is no video file yet. Downloads come with the video step.")}>Download</Button>
  );
}

function Editor({ video, notConnected, onPost }: { video: Video; notConnected: boolean; onPost: () => void }) {
  const studio = useStudio();
  const [connectedHere, setConnectedHere] = useState(false);
  const connected = connectedHere || (studio.connected && !notConnected);

  const [caption, setCaption] = useState(video.caption);
  const [hashtags, setHashtags] = useState(video.hashtags);
  const [aiLabel, setAiLabel] = useState(true);
  const [cover, setCover] = useState(0);
  const frames = video.scenes.slice(0, 5);
  const frame = frames[cover] ?? frames[0];
  const tags = hashtags.split(/\s+/).filter(Boolean).length;
  const other = `${video.topic} Here is the short answer. Save this one, and send it to a curious friend.`;

  return (
    <div className="mt-6 flex flex-col gap-10 md:flex-row md:gap-8 lg:mt-10 lg:gap-[62px]">
      <div className="mx-auto w-[276px] max-w-full shrink-0 md:mx-0">
        {frame && <SceneFrame scene={frame} />}
        <div className="mb-3 mt-7 flex items-center justify-between text-[13px]">
          <h2 className="font-sans tracking-normal">Cover</h2>
          <Button look="link" onClick={() => setCover((cover + 1) % frames.length)}>Pick another frame</Button>
        </div>
        <div className="grid grid-cols-5 gap-[7px]">
          {frames.map((scene, i) => (
            <button key={scene.id} type="button" aria-label={`Use scene ${i + 1} as cover`} aria-pressed={i === cover} onClick={() => setCover(i)}
              className={`grid aspect-[9/16] place-items-center rounded-md border bg-field ${i === cover ? "border-brand ring-1 ring-brand" : "border-line"}`}>
              <SceneArt art={scene.art} className="w-9" tiny />
            </button>
          ))}
        </div>
      </div>

      <div className="min-w-0 max-w-[600px] flex-1">
        {connected ? (
          <div className="flex items-center gap-3.5 border-b border-line pb-5">
            <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line bg-field text-xs font-medium text-brand">EV</span>
            Posting to {instagramName}
            <span className="ml-auto flex items-center gap-1.5 text-[13px] text-muted"><Dot on={false} /> Connected</span>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-x-10 gap-y-4 rounded-lg border border-line bg-field p-5 max-sm:flex-wrap">
            <p className="max-w-56 leading-relaxed">Connect Instagram to post. Your video is saved and you can still download it.</p>
            <Button small onClick={() => { studio.setConnected(true); setConnectedHere(true); }}>Connect Instagram</Button>
          </div>
        )}

        <div className="mb-2 mt-7 flex justify-between text-[13px]">
          <label htmlFor="caption" className="font-medium">Caption</label>
          <span className="text-muted">{caption.length.toLocaleString("en-US")} / 2,200</span>
        </div>
        <textarea id="caption" value={caption} maxLength={2200} onChange={(event) => setCaption(event.target.value)}
          className="block h-[150px] w-full lg:h-[118px] resize-none rounded-lg border border-line bg-field px-5 py-3.5 leading-relaxed outline-none focus:border-brand" />
        <div className="mb-2 mt-7 flex justify-between text-[13px]">
          <label htmlFor="hashtags" className="font-medium">Hashtags</label>
          <span className="text-muted">{tags} / 30</span>
        </div>
        <input id="hashtags" value={hashtags} onChange={(event) => setHashtags(event.target.value)}
          className="h-[50px] w-full rounded-lg border border-line bg-field px-5 outline-none focus:border-brand" />
        <Button look="link" className="mt-3.5" onClick={() => setCaption(caption === other ? video.caption : other)}>Write another version</Button>

        <div className="mt-7 flex items-center justify-between border-y border-line py-3.5">
          Mark as AI-generated <Toggle on={aiLabel} onChange={setAiLabel} label="Mark as AI-generated" />
        </div>
        <div className="mt-9 flex gap-3.5">
          <Button disabled={!connected || tags > 30} onClick={onPost}>Post now</Button>
          <Download />
        </div>
      </div>
    </div>
  );
}

function Cover({ video }: { video: Video }) {
  return video.scenes[0] && <SceneFrame scene={video.scenes[0]} className="mx-auto w-[194px]" />;
}

/** Pretends to post. Nothing leaves this computer. */
function Posting({ video, onDone }: { video: Video; onDone: () => void }) {
  const [progress, setProgress] = useState(0.1);
  useEffect(() => {
    const timer = setTimeout(() => (progress >= 1 ? onDone() : setProgress(progress + 0.15)), 700);
    return () => clearTimeout(timer);
  }, [progress, onDone]);
  return (
    <div className="m-auto py-10 text-center">
      <Cover video={video} />
      <h2 className="mt-7 text-[32px] lg:text-[42px] leading-[1.15]">Posting to Instagram</h2>
      <p className="mt-2 text-muted">This usually takes a few minutes. You can close this page.</p>
      <div className="mx-auto my-7 w-[250px]"><Bar value={Math.min(1, progress)} label="Posting" /></div>
      <ButtonLink look="link" href="/">Back to videos</ButtonLink>
    </div>
  );
}

function Posted({ video }: { video: Video }) {
  const router = useRouter();
  return (
    <div className="m-auto py-10 text-center">
      <Cover video={video} />
      <h2 className="mx-auto mt-7 max-w-64 text-[32px] lg:text-[42px] leading-[1.15]">Your video is on Instagram</h2>
      <p className="mb-7 mt-2 text-muted">Posted to {instagramName} {video.status === "posted" ? video.when : "just now"}</p>
      <InstagramLink>View on Instagram</InstagramLink>
      <div className="mt-5 flex justify-center gap-7">
        <Button look="link" onClick={() => router.push("/videos/new/idea")}>Make another video</Button>
        <Download look="link" />
      </div>
    </div>
  );
}

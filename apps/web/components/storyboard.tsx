"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { Scene } from "@/lib/sample-data";
import { useStudio, useVideo } from "@/lib/studio";
import { newId, totalSeconds } from "@/lib/video";
import { ChatBox } from "./chat-box";
import { claimCount, SceneCards, StoryboardTotals } from "./scene-card";
import { SceneArt } from "./scene-frame";
import { Button, Dialog } from "./ui";
import { VideoHeader } from "./video-header";

export function Storyboard({ id, show }: { id: string; show?: string | string[] }) {
  const router = useRouter();
  const { update } = useStudio();
  const video = useVideo(id);
  const { scenes } = video;

  const [history, setHistory] = useState<Scene[][]>([]);
  const [chat, setChat] = useState([["Make scene 2 simpler", "Done. Scene 2 is shorter now."]]);
  const [asking, setAsking] = useState(show === "claim");
  const typingIn = useRef<string>(undefined);

  /** Saves the scenes and remembers the old ones, so that Undo can bring them back. */
  function save(next: Scene[], typing?: string) {
    // One run of typing in the same scene is a single undo step.
    if (!typing || typingIn.current !== typing) setHistory([...history, scenes]);
    typingIn.current = typing;
    update(video.id, { scenes: next });
  }
  function undo() {
    const last = history.at(-1);
    if (!last) return;
    typingIn.current = undefined;
    setHistory(history.slice(0, -1));
    update(video.id, { scenes: last });
  }
  const change = (sceneId: string, part: Partial<Scene>, typing?: string) =>
    save(scenes.map((scene) => (scene.id === sceneId ? { ...scene, ...part } : scene)), typing);
  function move(from: number, to: number) {
    const next = [...scenes];
    next.splice(to, 0, ...next.splice(from, 1));
    save(next);
  }
  function createVideo() {
    update(video.id, { status: "creating", when: "just now" });
    router.push(`/videos/${video.id}/creating`);
  }

  const open = scenes.filter((scene) => scene.claimOpen);

  return (
    <>
      <VideoHeader video={video} step="Storyboard">
        <span className="text-[13px] text-muted">Saved</span>
        <Button look="quiet" disabled={!history.length} className="disabled:opacity-40" onClick={undo}>Undo</Button>
      </VideoHeader>

      <div className="mt-6 flex flex-col gap-8 lg:mt-10 lg:flex-row lg:gap-10">
        <div className="min-w-0 flex-1">
          <SceneCards
            cards={scenes.map(({ claimOpen, art, ...scene }) => ({
              ...scene,
              claims: claimOpen ? [{ id: "claim" }] : [],
              picture: (
                <div className="flex h-[136px] w-[78px] shrink-0 flex-col items-center justify-between rounded-md border border-line bg-field pb-2.5 pt-9 max-sm:row-span-2">
                  <SceneArt art={art} className="w-14" tiny />
                  <span aria-hidden className="flex w-full flex-col items-center gap-1">
                    <span className="h-[3px] w-11 rounded bg-slate-500" /><span className="h-[3px] w-8 rounded bg-brand" />
                  </span>
                </div>
              ),
            }))}
            onMove={move}
            onDuplicate={(i) => save(scenes.toSpliced(i + 1, 0, { ...scenes[i]!, id: newId() }))}
            onDelete={(i) => save(scenes.toSpliced(i, 1))}
            onNarration={(i, narration) => change(scenes[i]!.id, { narration }, scenes[i]!.id)}
            onChecked={(i) => change(scenes[i]!.id, { claimOpen: false })} />
          <Button look="link" className="mt-6 gap-2 !text-muted" onClick={() => save([...scenes, {
            id: newId(), title: "New scene", narration: "", moves: "Not planned yet", seconds: 5, art: "blank",
          }])}>
            <Plus size={14} aria-hidden /> Add scene
          </Button>
        </div>

        <aside className="contents lg:sticky lg:top-10 lg:flex lg:w-[260px] lg:shrink-0 lg:flex-col lg:self-start lg:border-l lg:border-line lg:pl-7">
          <div className="max-lg:border-t max-lg:border-line max-lg:pt-6">
            <h2 className="mb-4 text-base">Change something</h2>
            <div className="mb-4 flex max-h-72 flex-col gap-3 overflow-y-auto text-[13px]">
              {chat.map(([request, answer], i) => (
                <div key={i} className="flex flex-col gap-3">
                  <p className="ml-auto rounded-lg bg-field px-3.5 py-2">{request}</p>
                  <p className="rounded-lg border border-line px-3.5 py-2">{answer}</p>
                </div>
              ))}
          </div>
          <ChatBox placeholder="Tell Explanimo what to change"
            onSend={(text) => setChat([...chat, [text, "AI changes come later. For now, you can edit the text of each scene yourself."]])} />
          </div>
          <hr className="my-6 border-line max-lg:hidden" />
          <StoryboardTotals scenes={scenes.length} seconds={totalSeconds(scenes)} open={open.length}>
            <Button className="lg:w-full" onClick={() => (open.length ? setAsking(true) : createVideo())}>Create video</Button>
          </StoryboardTotals>
        </aside>
      </div>

      {asking && open[0] && (
        <Dialog title={open.length === 1 ? "1 claim is not checked yet" : `${claimCount(open.length)} are not checked yet`} onClose={() => setAsking(false)} actions={
          <>
            <Button look="plain" small onClick={createVideo}>Create anyway</Button>
            <Button small onClick={() => setAsking(false)}>Go back and check</Button>
          </>
        }>
          Scene {scenes.indexOf(open[0]) + 1} says: {open[0].narration}
        </Dialog>
      )}
    </>
  );
}

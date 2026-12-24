"use client";

import { GripVertical, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { Scene } from "@/lib/sample-data";
import { useStudio, useVideo } from "@/lib/studio";
import { newId, totalSeconds } from "@/lib/video";
import { ChatBox } from "./chat-box";
import { SceneArt } from "./scene-frame";
import { Button, Dialog, Dot, Menu } from "./ui";
import { VideoHeader } from "./video-header";

export function Storyboard({ id, show }: { id: string; show?: string | string[] }) {
  const router = useRouter();
  const { update } = useStudio();
  const video = useVideo(id);
  const { scenes } = video;

  const [history, setHistory] = useState<Scene[][]>([]);
  const [chat, setChat] = useState([["Make scene 2 simpler", "Done. Scene 2 is shorter now."]]);
  const [asking, setAsking] = useState(show === "claim");
  const [dragged, setDragged] = useState<number>();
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
  const claims = `${open.length} claim${open.length === 1 ? "" : "s"}`;

  return (
    <>
      <VideoHeader video={video} step="Storyboard">
        <span className="text-[13px] text-muted">Saved</span>
        <Button look="quiet" disabled={!history.length} className="disabled:opacity-40" onClick={undo}>Undo</Button>
      </VideoHeader>

      <div className="mt-6 flex flex-col gap-8 lg:mt-10 lg:flex-row lg:gap-10">
        <div className="min-w-0 flex-1">
          <ol className="flex flex-col gap-5">
            {scenes.map((scene, i) => (
              <li key={scene.id} onDragOver={(event) => dragged !== undefined && event.preventDefault()}
                onDrop={() => { if (dragged !== undefined && dragged !== i) move(dragged, i); setDragged(undefined); }}
                className={`flex gap-5 rounded-lg border border-line p-5 max-sm:grid max-sm:grid-cols-[auto_minmax(0,1fr)] max-sm:gap-x-3.5 max-sm:gap-y-2 max-sm:p-3.5 ${dragged === i ? "opacity-50" : ""}`}>
                <div draggable onDragStart={() => setDragged(i)} onDragEnd={() => setDragged(undefined)} title="Drag to move"
                  className="flex w-5 shrink-0 cursor-grab flex-col max-sm:hidden items-center gap-1.5 text-[13px]">
                  <GripVertical size={14} aria-hidden className="text-muted" />{i + 1}
                </div>
                <div className="flex h-[136px] w-[78px] shrink-0 flex-col items-center justify-between rounded-md border border-line bg-field pb-2.5 pt-9 max-sm:row-span-2">
                  <SceneArt art={scene.art} className="w-14" tiny />
                  <span aria-hidden className="flex w-full flex-col items-center gap-1">
                    <span className="h-[3px] w-11 rounded bg-slate-500" /><span className="h-[3px] w-8 rounded bg-brand" />
                  </span>
                </div>
                <div className="flex min-w-0 flex-1 flex-col text-[13px] max-sm:contents">
                  <div className="flex items-center gap-3 text-[13px] text-muted max-sm:items-start">
                    <p className="mr-auto max-sm:pt-2.5"><span className="sm:hidden">{i + 1}. </span><span className="max-sm:hidden">On-screen: </span><strong className="font-medium text-ink">{scene.title}</strong></p>
                    <span className="whitespace-nowrap max-sm:leading-10">{scene.seconds} s</span>
                    <Menu label={`Options for scene ${i + 1}`} className="hover:bg-field max-sm:-mr-2" items={[
                      ...(i > 0 ? [{ name: "Move up", run: () => move(i, i - 1) }] : []),
                      ...(i < scenes.length - 1 ? [{ name: "Move down", run: () => move(i, i + 1) }] : []),
                      { name: "Duplicate", run: () => save(scenes.toSpliced(i + 1, 0, { ...scene, id: newId() })) },
                      ...(scenes.length > 1 ? [{ name: "Delete", run: () => save(scenes.toSpliced(i, 1)) }] : []),
                    ]} />
                  </div>
                  <textarea id={`narration-${scene.id}`} rows={2} value={scene.narration} aria-label={`Narration of scene ${i + 1}`}
                    onChange={(event) => change(scene.id, { narration: event.target.value }, scene.id)}
                    className="-mx-2 mt-1 resize-none max-sm:order-1 max-sm:col-span-2 max-sm:mx-0 max-sm:bg-field max-lg:!text-[16px] rounded-md px-2 py-1.5 text-sm leading-relaxed outline-none field-sizing-content hover:bg-field focus:bg-field" />
                  <p className="mt-auto pt-2 text-[13px] text-muted">Moves: {scene.moves}</p>
                  {scene.claimOpen && (
                    <div className="mt-3 flex items-center gap-4 border-t border-line pt-3 text-[13px] max-sm:order-2 max-sm:col-span-2 max-sm:mt-1 max-sm:flex-wrap max-sm:gap-y-0">
                      <span className="mr-auto flex items-center gap-2"><Dot /> Check this claim</span>
                      <Button look="link" onClick={() => change(scene.id, { claimOpen: false })}>Mark as checked</Button>
                      <Button look="quiet" onClick={() => document.getElementById(`narration-${scene.id}`)?.focus()}>Edit</Button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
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
          <div className="max-sm:!-mb-6 sm:max-lg:!-mb-8 max-lg:rounded-b-2xl max-lg:sticky max-lg:bottom-0 max-lg:z-10 max-lg:-mx-4 max-lg:border-t max-lg:border-line max-lg:bg-white max-lg:px-4 max-lg:py-3 sm:max-lg:-mx-8 sm:max-lg:px-8 max-lg:flex max-lg:items-center max-lg:justify-between max-lg:gap-4">
            <div>
              <p>{scenes.length} scenes, about {totalSeconds(scenes)} seconds</p>
              <p className="mt-1 flex lg:mb-4 lg:mt-1.5 items-center gap-2 text-[13px] text-muted">
                <Dot on={open.length > 0} /> {open.length ? `${claims} to check` : "All claims checked"}
              </p>
            </div>
            <Button className="lg:w-full" onClick={() => (open.length ? setAsking(true) : createVideo())}>Create video</Button>
          </div>
        </aside>
      </div>

      {asking && open[0] && (
        <Dialog title={open.length === 1 ? "1 claim is not checked yet" : `${claims} are not checked yet`} onClose={() => setAsking(false)} actions={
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

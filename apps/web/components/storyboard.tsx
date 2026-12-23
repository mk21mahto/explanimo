"use client";

import { GripVertical, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { Scene } from "@/lib/sample-data";
import { useStudio, useVideo } from "@/lib/studio";
import { totalSeconds } from "@/lib/video";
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

      <div className="mt-10 flex gap-10">
        <div className="min-w-0 flex-1">
          <ol className="flex flex-col gap-5">
            {scenes.map((scene, i) => (
              <li key={scene.id} onDragOver={(event) => dragged !== undefined && event.preventDefault()}
                onDrop={() => { if (dragged !== undefined && dragged !== i) move(dragged, i); setDragged(undefined); }}
                className={`flex gap-5 rounded-lg border border-line p-5 ${dragged === i ? "opacity-50" : ""}`}>
                <div draggable onDragStart={() => setDragged(i)} onDragEnd={() => setDragged(undefined)} title="Drag to move"
                  className="flex w-5 shrink-0 cursor-grab flex-col items-center gap-1.5 text-[13px]">
                  <GripVertical size={14} aria-hidden className="text-muted" />{i + 1}
                </div>
                <div className="flex h-[136px] w-[78px] shrink-0 flex-col items-center justify-between rounded-md border border-line bg-field pb-2.5 pt-9">
                  <SceneArt art={scene.art} className="w-14" tiny />
                  <span aria-hidden className="flex w-full flex-col items-center gap-1">
                    <span className="h-[3px] w-11 rounded bg-slate-500" /><span className="h-[3px] w-8 rounded bg-brand" />
                  </span>
                </div>
                <div className="flex min-w-0 flex-1 flex-col text-[13px]">
                  <div className="flex items-center gap-3 text-muted">
                    <p className="mr-auto">On-screen: <strong className="font-medium text-ink">{scene.title}</strong></p>
                    {scene.seconds} s
                    <Menu label={`Options for scene ${i + 1}`} className="hover:bg-field" items={[
                      ...(i > 0 ? [{ name: "Move up", run: () => move(i, i - 1) }] : []),
                      ...(i < scenes.length - 1 ? [{ name: "Move down", run: () => move(i, i + 1) }] : []),
                      { name: "Duplicate", run: () => save(scenes.toSpliced(i + 1, 0, { ...scene, id: crypto.randomUUID() })) },
                      ...(scenes.length > 1 ? [{ name: "Delete", run: () => save(scenes.toSpliced(i, 1)) }] : []),
                    ]} />
                  </div>
                  <textarea id={`narration-${scene.id}`} rows={2} value={scene.narration} aria-label={`Narration of scene ${i + 1}`}
                    onChange={(event) => change(scene.id, { narration: event.target.value }, scene.id)}
                    className="-mx-2 mt-1 resize-none rounded-md px-2 py-1.5 text-sm leading-relaxed outline-none field-sizing-content hover:bg-field focus:bg-field" />
                  <p className="mt-auto pt-2 text-muted">Moves: {scene.moves}</p>
                  {scene.claimOpen && (
                    <div className="mt-3 flex items-center gap-4 border-t border-line pt-3">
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
            id: crypto.randomUUID(), title: "New scene", narration: "", moves: "Not planned yet", seconds: 5, art: "blank",
          }])}>
            <Plus size={14} aria-hidden /> Add scene
          </Button>
        </div>

        <aside className="sticky top-10 flex w-[260px] shrink-0 flex-col self-start border-l border-line pl-7">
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
          <hr className="my-6 border-line" />
          <p>{scenes.length} scenes, about {totalSeconds(scenes)} seconds</p>
          <p className="mb-4 mt-1.5 flex items-center gap-2 text-[13px] text-muted">
            <Dot on={open.length > 0} /> {open.length ? `${claims} to check` : "All claims checked"}
          </p>
          <Button className="w-full" onClick={() => (open.length ? setAsking(true) : createVideo())}>Create video</Button>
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

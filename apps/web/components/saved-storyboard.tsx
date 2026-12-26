"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import {
  describeMoves, estimatedSeconds, maxScenes, maxSeconds, openClaims, sceneSeconds, withNarration, type Version, type VersionContent, type VersionScene,
} from "@explanimo/shared/version-rules";
import { Problem, send } from "@/lib/send";
import { handOver, useAutosave } from "@/lib/use-autosave";
import { newId } from "@/lib/video";
import { claimCount, SceneCards, StoryboardTotals } from "./scene-card";
import { ScenePicture, ScenePlayer } from "./scene-preview";
import { Button, Dialog } from "./ui";
import { VideoHeader } from "./video-header";

/** The storyboard of the person's own video. Every change is saved by itself. */
export function SavedStoryboard({ videoId, title, version, finishedId }: {
  videoId: string; title: string; version: Version;
  /** The finished version that this storyboard was made from. The person can go back to it. */
  finishedId?: string;
}) {
  const router = useRouter();
  const { saver, content, status, problem: unsaved, offered } = useAutosave(version);
  const change = (next: VersionContent) => saver.change(next);
  const { locked } = saver;
  const { scenes, claims } = content;

  const [history, setHistory] = useState<VersionContent[]>([]);
  const [playing, setPlaying] = useState<string>();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  /** The scene as it was before this run of typing, so that its movements keep their places. */
  const typing = useRef<{ field: string; scene: VersionScene }>(undefined);

  function edit(next: Partial<VersionContent>) {
    typing.current = undefined;
    setHistory([...history, content]);
    change({ ...content, ...next });
  }
  function type(index: number, field: "narration" | "heading", text: string) {
    const scene = scenes[index]!, run = `${field} ${scene.id}`;
    // One run of typing in the same field is a single undo step.
    if (typing.current?.field !== run) {
      typing.current = { field: run, scene };
      setHistory([...history, content]);
    }
    const typed = field === "heading" ? { ...scene, heading: text } : { ...withNarration(typing.current.scene, text), heading: scene.heading };
    change({ claims, scenes: scenes.with(index, typed) });
  }
  function duplicate(index: number) {
    const scene = scenes[index]!, id = newId();
    // The copy says the same, so the same claims need a check there too.
    const copied = open.filter(({ sceneId }) => sceneId === scene.id).map((claim) => ({ ...claim, id: newId(), sceneId: id }));
    edit({ scenes: scenes.toSpliced(index + 1, 0, { ...scene, id }), claims: [...claims, ...copied] });
  }
  function undo() {
    const last = history.at(-1);
    if (!last) return;
    typing.current = undefined;
    setHistory(history.slice(0, -1));
    change(last);
  }
  function move(from: number, to: number) {
    const next = [...scenes];
    next.splice(to, 0, ...next.splice(from, 1));
    edit({ scenes: next });
  }

  async function run(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setProblem("");
    try {
      await work();
    } catch (error) {
      setProblem(error instanceof Problem ? error.message : "Something went wrong. Please try again.");
    }
    setBusy(false);
  }
  const approve = (continueWithOpenClaims: boolean) => run(async () => {
    setAsking(false);
    // The header says why if this did not work.
    if (!(await saver.saveAll())) return;
    try {
      await send("POST", `/api/versions/${version.id}/create-video`, { saveNumber: saver.saveNumber, continueWithOpenClaims });
    } catch (error) {
      if (error instanceof Problem && error.code === "save_conflict") return saver.conflict(error.message);
      throw error;
    }
    saver.locked = true;
    router.push(`/videos/${videoId}/creating`);
  });
  const editAgain = () => run(async () => {
    const { version: copy } = await send("POST", `/api/versions/${version.id}/copy`, {});
    if (offered) {
      handOver(copy, offered);
      saver.dropOffered();
    }
    router.refresh();
  });

  const backToVideo = () => run(async () => {
    // Edits that do not reach the server stay in this browser, and the header says so.
    if (!locked && !offered && !(await saver.saveAll())) return;
    await send("POST", `/api/videos/${videoId}/undo`, { versionId: finishedId });
    router.push(`/videos/${videoId}/review`);
  });

  const open = openClaims(content);
  const seconds = estimatedSeconds(scenes);
  const tooLong = seconds > maxSeconds;
  const target = version.targetSeconds;
  const note = tooLong
    ? `That is too long. At most ${maxSeconds} seconds fit.`
    : Math.abs(seconds - target) > target / 10 ? `You chose ${target} seconds.` : undefined;
  const play = useCallback((id: string) => setPlaying(id), []);
  const shown = scenes.findIndex(({ id }) => id === playing);
  const trouble = unsaved ?? problem;
  const fixed = locked || busy || Boolean(offered) || status === "conflict";

  return (
    <>
      <VideoHeader title={title} step="Storyboard">
        <span role="status" className="text-[13px] text-muted">{locked ? "Approved" : status === "saved" ? "Saved" : unsaved ? "Not saved yet" : "Saving"}</span>
        {!locked && <Button look="quiet" disabled={!history.length || fixed} className="disabled:opacity-40" onClick={undo}>Undo</Button>}
      </VideoHeader>
      {finishedId && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-lg border border-line bg-field px-4 py-3">
          <p className="min-w-0 text-[13px] leading-relaxed sm:flex-1">
            <span className="font-medium">Your finished video is still saved.</span> To change it by chat, go back to it. Your edits here stay saved too.
          </p>
          <Button small disabled={busy} onClick={backToVideo}>Back to the video</Button>
        </div>
      )}
      {trouble && (
        <p role="alert" className="mt-4 flex flex-wrap items-center gap-x-4 text-[13px] font-medium text-brand">
          {trouble}
          {status === "conflict"
            ? <Button look="link" className="underline" onClick={() => { saver.keep(); window.location.reload(); }}>Load the newer version</Button>
            : unsaved && <Button look="link" className="underline" onClick={() => void saver.saveAll()}>Try again</Button>}
        </p>
      )}
      {offered && (
        <div role="alert" className="mt-4 rounded-lg border border-line bg-field px-4 py-3 text-[13px]">
          <p>
            {locked
              ? "This browser still has edits that were not saved before the storyboard was approved. “Edit again” brings them back."
              : "This browser still has edits that were not saved, and the storyboard was changed somewhere else since then. Below is the saved one. Which one do you want to keep?"}
          </p>
          <div className="mt-2 flex flex-wrap gap-x-5">
            {!locked && <Button look="link" onClick={() => { setHistory([...history, content]); saver.useOffered(); }}>Use my edits</Button>}
            <Button look="quiet" onClick={() => saver.dropOffered()}>{locked ? "Delete my edits" : "Keep the saved one"}</Button>
          </div>
        </div>
      )}

      <div className="mt-6 flex flex-col gap-8 lg:mt-10 lg:flex-row lg:gap-10">
        <div className="min-w-0 flex-1">
          <SceneCards
            locked={fixed}
            cards={scenes.map((scene, i) => ({
              id: scene.id,
              title: scene.heading,
              narration: scene.narration,
              moves: describeMoves(scene),
              seconds: Math.round(sceneSeconds(scene.narration)),
              claims: open.filter(({ sceneId }) => sceneId === scene.id).map(({ id, text, reason }) => ({ id, text: `“${text}” ${reason}` })),
              picture: <ScenePicture scene={scene} number={i + 1} onPlay={play} />,
            }))}
            onMove={move}
            onDuplicate={scenes.length < maxScenes ? duplicate : undefined}
            onDelete={(i) => edit({ scenes: scenes.toSpliced(i, 1) })}
            onNarration={(i, text) => type(i, "narration", text)}
            onTitle={(i, text) => type(i, "heading", text)}
            onChecked={(_, id) => edit({ claims: claims.map((claim) => (claim.id === id ? { ...claim, state: "checked" } : claim)) })} />
        </div>

        <aside className="contents lg:sticky lg:top-10 lg:block lg:w-[260px] lg:shrink-0 lg:self-start lg:border-l lg:border-line lg:pl-7">
          <p className="text-[13px] text-muted lg:mb-6">
            {locked
              ? "You approved this storyboard. Create the video from it, or edit it again."
              : "Press a picture to play its scene without sound. You can type over every text. The finished video has the voice and captions."}
          </p>
          <StoryboardTotals scenes={scenes.length} seconds={seconds} open={open.length} note={note}>
            {locked
              ? <div className="flex shrink-0 flex-col gap-2">
                  <Button className="lg:w-full" disabled={busy || Boolean(offered)} onClick={() => approve(true)}>{busy ? "One moment" : "Create video"}</Button>
                  <Button look="plain" className="lg:w-full" disabled={busy} onClick={editAgain}>Edit again</Button>
                </div>
              : <Button className="lg:w-full" disabled={fixed || tooLong} onClick={() => (open.length ? setAsking(true) : void approve(false))}>
                  {busy ? "One moment" : "Approve and create video"}
                </Button>}
          </StoryboardTotals>
        </aside>
      </div>

      {shown >= 0 && (
        <ScenePlayer key={playing} scene={scenes[shown]!} onClose={() => setPlaying(undefined)}
          onNext={shown < scenes.length - 1 ? () => setPlaying(scenes[shown + 1]!.id) : undefined} />
      )}
      {asking && open[0] && (
        <Dialog title={open.length === 1 ? "1 claim is not checked yet" : `${claimCount(open.length)} are not checked yet`} onClose={() => setAsking(false)} actions={
          <>
            <Button look="plain" small onClick={() => approve(true)}>Approve anyway</Button>
            <Button small onClick={() => setAsking(false)}>Go back and check</Button>
          </>
        }>
          <ul className="flex flex-col gap-2">
            {open.map(({ id, sceneId, text }) => <li key={id}>Scene {scenes.findIndex((scene) => scene.id === sceneId) + 1} says: {text}</li>)}
          </ul>
        </Dialog>
      )}
    </>
  );
}

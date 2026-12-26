"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { VersionScene } from "@explanimo/shared/version-rules";
import type { Job } from "@/lib/jobs";
import { describe, Problem, send } from "@/lib/send";
import { SceneStill } from "./scene-preview";
import { Bar, Button, Dot } from "./ui";
import { VideoHeader } from "./video-header";

/** How far the job is, from 0 to 1. The voice takes about a quarter of the time. */
function progress({ currentStep, sceneProgress = [], rendered = 0 }: Job) {
  if (currentStep === "verify") return 0.97;
  if (currentStep === "render" || currentStep === "timing") return 0.25 + rendered * 0.7;
  return (sceneProgress.filter(({ voice }) => voice === "done").length / Math.max(1, sceneProgress.length)) * 0.25;
}

function stepText({ state, currentStep, rendered = 0 }: Job) {
  if (state === "queued") return "Waiting to start";
  if (currentStep === "render") return rendered ? `Making the pictures, ${Math.round(rendered * 100)}% done` : "Getting the pictures ready";
  if (currentStep === "verify") return "Checking the finished video";
  return currentStep === "timing" ? "Matching the drawings to the voice" : "Recording the voice";
}

/** Shown while the person's own video is being made, or when that failed. It asks for news every 2 seconds. */
export function SavedCreating({ title, videoId, versionId, saveNumber, scenes, isChange, job: first }: {
  title: string; videoId: string; versionId: string; saveNumber: number; scenes: VersionScene[]; job: Job;
  /** A new version after a change by chat. If it is cancelled or fails, the finished video from before is shown again. */
  isChange: boolean;
}) {
  const router = useRouter();
  const [job, setJob] = useState(first);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const working = job.state === "queued" || job.state === "running";

  useEffect(() => {
    // The page then shows the finished video, or the storyboard after a cancel in another tab.
    if (job.state === "done" || job.state === "cancelled" || (job.state === "failed" && isChange)) return router.refresh();
    if (!working) return;
    let current = true;
    const timer = setInterval(async () => {
      if (document.hidden) return;
      const answer = await fetch(`/api/jobs/${job.id}`).catch(() => undefined);
      if (answer?.status === 401) return window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      const news: Job | undefined = answer?.ok ? (await answer.json().catch(() => undefined))?.job : undefined;
      if (news && current) setJob(news);
    }, 2000);
    return () => { current = false; clearInterval(timer); };
  }, [job.id, job.state, working, isChange, router]);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setProblem("");
    try {
      await work();
    } catch (error) {
      // Another tab was faster, or the video was finished in the meantime.
      if (error instanceof Problem && ["wrong_status", "save_conflict", "job_running"].includes(error.code ?? "")) router.refresh();
      else setProblem(error instanceof Problem ? error.message : "Something went wrong. Please try again.");
    }
    setBusy(false);
  }
  const cancel = () => run(async () => { await send("POST", `/api/jobs/${job.id}/cancel`, {}); router.push(`/videos/${videoId}/${isChange ? "review" : "storyboard"}`); });
  const again = () => run(async () => setJob((await send("POST", `/api/versions/${versionId}/create-video`, { saveNumber })).job));
  const edit = () => run(async () => { await send("POST", `/api/versions/${versionId}/copy`, {}); router.push(`/videos/${videoId}/storyboard`); });

  const voiceOf = (id: string) => job.sceneProgress?.find(({ sceneId }) => sceneId === id)?.voice;
  const speaking = scenes.find(({ id }) => voiceOf(id) === "working");
  const failed = job.state === "failed" && !isChange;

  return (
    <>
      <VideoHeader title={title} step="Video" />
      <div className="m-auto flex w-full max-w-[664px] flex-col gap-8 py-6 sm:flex-row lg:gap-14 lg:py-10">
        <SceneStill scene={speaking ?? scenes[0]!} className="w-[160px] shrink-0 self-center sm:w-[220px] sm:self-start" />
        <div className="min-w-0 flex-1">
          <h2 className="text-[32px] leading-[1.15] lg:text-[42px]">{failed ? "The video is not finished" : isChange ? "Making the new version" : "Creating your video"}</h2>
          {failed
            ? <p role="alert" className="mt-2 text-muted">{describe(job.error)} Your storyboard is saved.</p>
            : <p className="mt-2 text-muted">This takes a few minutes. You can close this page, but leave the Mac on and open.{isChange && " Your last video stays saved."}</p>}
          {!failed && (
            <>
              <p className="mb-2 mt-7 text-[13px]" aria-live="polite">{job.state === "done" ? "Finished" : stepText(job)}</p>
              <Bar value={job.state === "done" ? 1 : progress(job)} label="Progress of the video" />
            </>
          )}
          <ol className="mt-7 border-t border-line">
            {scenes.map(({ id, heading }, i) => {
              const voice = voiceOf(id), active = voice === "working" && working;
              return (
                <li key={id} className={`flex justify-between gap-3 border-b border-line py-[7px] ${active ? "font-medium" : ""} ${voice === "done" ? "" : active ? "" : "text-muted"}`}>
                  <span className="min-w-0 truncate">{i + 1}. {heading}</span>
                  <span className={`flex shrink-0 items-center gap-1.5 text-[13px] ${active ? "text-brand" : "text-muted"}`}>
                    {active && <Dot />}{voice === "done" ? "Voice ready" : active ? "Speaking" : failed ? "Not started" : "Waiting"}
                  </span>
                </li>
              );
            })}
          </ol>
          {problem && <p role="alert" className="mt-5 text-[13px] font-medium text-brand">{problem}</p>}
          <div className="mt-8 flex items-center gap-x-7 gap-y-2 max-lg:flex-wrap">
            {failed ? (
              <>
                <Button disabled={busy} onClick={again}>{busy ? "One moment" : "Try again"}</Button>
                <Button look="quiet" disabled={busy} onClick={edit}>Edit the storyboard</Button>
              </>
            ) : working && <Button look="quiet" disabled={busy} onClick={cancel}>Cancel</Button>}
          </div>
        </div>
      </div>
    </>
  );
}

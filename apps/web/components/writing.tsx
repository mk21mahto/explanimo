"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Job } from "@/lib/jobs";
import { describe, Problem, send } from "@/lib/send";
import { Button, ButtonLink, Dot } from "./ui";
import { VideoHeader } from "./video-header";

/** Shown while the storyboard is being written, or when that failed. It asks for news every 2 seconds. */
export function Writing({ videoId, title, job: first }: { videoId: string; title: string; job: Job }) {
  const router = useRouter();
  const [job, setJob] = useState(first);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const working = job.state === "queued" || job.state === "running";

  useEffect(() => {
    // The page then shows the storyboard instead.
    if (job.state === "done") return router.refresh();
    if (!working) return;
    const timer = setInterval(async () => {
      if (document.hidden) return;
      const answer = await fetch(`/api/jobs/${job.id}`).catch(() => undefined);
      if (answer?.status === 401) return window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      const news: Job | undefined = answer?.ok ? (await answer.json().catch(() => undefined))?.job : undefined;
      if (news && news.state !== job.state) setJob(news);
    }, 2000);
    return () => clearInterval(timer);
  }, [job.id, job.state, working, router]);

  async function again() {
    setBusy(true);
    setProblem("");
    try {
      setJob((await send("POST", `/api/videos/${videoId}/storyboard`, {})).job);
    } catch (error) {
      // Another tab was faster.
      if (error instanceof Problem && (error.code === "job_running" || error.code === "wrong_status")) router.refresh();
      else setProblem(error instanceof Problem ? error.message : "Something went wrong. Please try again.");
    }
    setBusy(false);
  }

  return (
    <>
      <VideoHeader title={title} step="Storyboard" />
      <div className="m-auto w-full max-w-[520px] py-10" aria-live="polite">
        {working || job.state === "done" ? (
          <>
            <h2 className="text-[32px] leading-[1.15] lg:text-[42px]">Writing your storyboard</h2>
            <p className="mt-3 text-muted">The AI writes the words and plans a drawing for every scene. This can take a few minutes. You can close this page and come back.</p>
            <p className="mt-7 flex animate-pulse items-center gap-2 text-[13px]"><Dot /> Working on it</p>
          </>
        ) : (
          <>
            <h2 className="text-[32px] leading-[1.15] lg:text-[42px]">The storyboard is not written yet</h2>
            <p role="alert" className="mt-3 text-muted">{problem || describe(job.error)} Your idea is saved.</p>
            <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-2">
              <Button disabled={busy} onClick={again}>{busy ? "One moment" : "Try again"}</Button>
              <ButtonLink look="quiet" href={`/videos/${videoId}/idea`}>Back to the idea</ButtonLink>
            </div>
          </>
        )}
      </div>
    </>
  );
}

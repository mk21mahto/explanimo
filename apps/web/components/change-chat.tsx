"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { dropDraft, keepDraft, readDraft } from "@/lib/draft";
import type { Job } from "@/lib/jobs";
import type { ReviewChat } from "@/lib/review-chat";
import { describe, Problem, send } from "@/lib/send";
import { clock } from "@/lib/video";
import { ChatBox } from "./chat-box";
import { SceneStill } from "./scene-preview";
import { Button, Dot } from "./ui";

type Suggestion = NonNullable<ReviewChat["suggestion"]>;

/** Changes to the finished video in plain words. The app first shows what would be different, and only a yes makes a new version. */
export function ChangeChat({ accountId, videoId, versionId, seconds, chat }: { accountId: string; videoId: string; versionId: string; seconds: number; chat: ReviewChat }) {
  const router = useRouter();
  const [job, setJob] = useState(chat.job);
  const [request, setRequest] = useState(chat.request ?? "");
  /** What the box starts with. A text that led to nothing comes back here. */
  const [draft, setDraft] = useState(chat.job?.state === "failed" ? chat.request ?? "" : "");
  /** The suggestion or answer from the server is no longer of interest. */
  const [closed, setClosed] = useState(false);
  const [busy, setBusy] = useState<"asking" | "other">();
  const [problem, setProblem] = useState("");
  const running = job?.state === "queued" || job?.state === "running";
  const [loading, startLoading] = useTransition();
  const waiting = running || loading || busy === "asking";
  /** The page has loaded again without a new answer, for example because the suggestion was dismissed in another tab. */
  const nothing = job?.state === "done" && !waiting;

  // Brings back a text that could not be sent because the login had ended.
  useEffect(() => {
    const kept = readDraft(accountId, window.location.pathname);
    if (kept) setDraft(kept);
  }, [accountId]);

  useEffect(() => {
    if (!job || !running) return;
    let current = true;
    const timer = setInterval(async () => {
      if (document.hidden) return;
      const answer = await fetch(`/api/jobs/${job.id}`).catch(() => undefined);
      if (answer?.status === 401) return window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      const news: Job | undefined = answer?.ok ? (await answer.json().catch(() => undefined))?.job : undefined;
      if (!news || !current || news.state === job.state) return;
      if (news.state === "failed" || news.state === "cancelled") setDraft(request);
      if (news.state !== "done") return setJob(news);
      // The page has to load the suggestion first. It normally starts this chat again, so "done" only stays when nothing new came.
      clearInterval(timer);
      startLoading(() => {
        setJob(news);
        router.refresh();
      });
    }, 2000);
    return () => { current = false; clearInterval(timer); };
  }, [job, running, request, router]);

  /** The buttons stay off when `work` gives true, because the next page is on its way. */
  async function run(kind: "asking" | "other", work: () => Promise<true | void>) {
    if (busy) return;
    setBusy(kind);
    setProblem("");
    try {
      if (await work()) return;
    } catch (error) {
      // Another tab was faster, so the page shows what is true now.
      if (error instanceof Problem && ["wrong_status", "job_running"].includes(error.code ?? "")) router.refresh();
      setProblem(error instanceof Problem ? error.message : "Something went wrong. Please try again.");
    }
    setBusy(undefined);
  }
  const ask = (text: string) => run("asking", async () => {
    setRequest(text);
    setDraft(text);
    try {
      const started = await send("POST", `/api/versions/${versionId}/changes`, { text });
      setClosed(true);
      setJob(started.job);
      dropDraft();
    } catch (error) {
      if (error instanceof Problem && error.signedOut) keepDraft(accountId, window.location.pathname, text);
      throw error;
    }
  });
  const cancel = () => run("other", async () => {
    const stopped = await send("POST", `/api/jobs/${job!.id}/cancel`, {});
    setDraft(request);
    setJob(stopped.job);
  });
  const confirm = (id: string) => run("other", async () => {
    await send("POST", `/api/messages/${id}/confirm`, {});
    router.push(`/videos/${videoId}/creating`);
    return true;
  });
  const dismiss = (id: string) => run("other", async () => {
    await send("POST", `/api/messages/${id}/dismiss`, {});
    setDraft(request);
    setClosed(true);
  });

  const suggestion = closed ? undefined : chat.suggestion, answer = closed ? undefined : chat.answer;
  const failure = job?.state === "failed" ? job.error : suggestion?.failed;
  const bubble = request && <p className="ml-5 whitespace-pre-wrap break-words rounded-lg bg-field px-3.5 py-2 leading-relaxed">{request}</p>;
  return (
    <section id="change-by-chat" aria-label="Change it by chat" aria-live="polite" className="rounded-[10px] border border-brand p-4">
      <h2 className="mb-3 text-base">Change it by chat</h2>
      {waiting ? (
        <>
          {bubble}
          <p className="mt-5 flex animate-pulse items-center gap-2 text-[13px]"><Dot /> Working out the change</p>
          <p className="mt-2 text-[13px] text-muted">This usually takes a minute or two, and at most about 6. Your video stays as it is until you say yes.</p>
          {running && <Button look="quiet" className="mt-2" disabled={Boolean(busy)} onClick={cancel}>Cancel</Button>}
        </>
      ) : suggestion ? (
        <>
          {bubble}
          {failure && <p role="alert" className="mt-4 text-[13px] font-medium text-brand">The new version was not made. {describe(failure)} Your video is unchanged.</p>}
          <SuggestionCard suggestion={suggestion} was={seconds}>
            <Button small disabled={Boolean(busy) || suggestion.tooLong} onClick={() => confirm(suggestion.id)}>{busy ? "One moment" : failure ? "Try again" : "Make this change"}</Button>
            <Button look="link" className="!text-muted" disabled={Boolean(busy)} onClick={() => dismiss(suggestion.id)}>Dismiss</Button>
          </SuggestionCard>
        </>
      ) : (
        <>
          {answer && <>{bubble}<p className="mb-4 mt-4 whitespace-pre-wrap break-words rounded-lg border border-line px-3.5 py-2 leading-relaxed">{answer}</p></>}
          {failure && <p role="alert" className="mb-4 text-[13px] font-medium text-brand">{describe(failure)} Your video is unchanged, and your text is still here.</p>}
          {nothing && (
            <p role="alert" className="mb-4 text-[13px] font-medium text-brand">
              There is no suggestion to show. Maybe it was closed in another tab. Your text is still here.{" "}
              <Button look="link" className="underline" onClick={() => window.location.reload()}>Load again</Button>
            </p>
          )}
          <ChatBox key={draft} initial={draft} placeholder="Tell Explanimo what to change" onSend={(text) => { void ask(text); return false; }} />
          <p className="mt-2 text-[13px] text-muted">For example: Make the ending shorter. You first see what would change.</p>
        </>
      )}
      {problem && <p role="alert" className="mt-4 text-[13px] font-medium text-brand">{problem}</p>}
    </section>
  );
}

const what = ({ kind, words, drawing }: Suggestion["changes"][number]) =>
  kind === "removed" ? "Removed" : kind === "new" ? "New scene" : words && drawing ? "New words and drawing" : words ? "New words" : drawing ? "New drawing" : "New title";

function SuggestionCard({ suggestion: { summary, note, changes, moved, same, claims, seconds, tooLong }, was, children }: { suggestion: Suggestion; was: number; children: React.ReactNode }) {
  return (
    <div className="mt-5 rounded-lg border border-slate-300 p-3.5">
      <p className="break-words font-medium leading-relaxed">{summary}</p>
      {note && <p className="mt-2 break-words text-[13px] leading-relaxed">{note}</p>}
      {/* A long list scrolls by itself on a computer, so that the video and the buttons stay in view. */}
      <ul tabIndex={0} aria-label="What would change" className="mt-3 flex flex-col gap-3 border-t border-line pt-3 text-[13px] lg:max-h-[40dvh] lg:overflow-y-auto">
        {changes.map((change) => (
          <li key={change.id} className="flex gap-3">
            {change.scene && change.drawing && <SceneStill scene={change.scene} className="w-16 shrink-0 self-start" />}
            <div className="min-w-0 break-words">
              <p className="font-medium">{change.kind === "removed" ? "Old scene" : "Scene"} {change.number}, {change.heading}</p>
              <p className="text-muted">{what(change)}</p>
              {change.scene && change.words && <p className="mt-1 leading-relaxed">{change.scene.narration ? `“${change.scene.narration}”` : "Nobody speaks in this scene."}</p>}
            </div>
          </li>
        ))}
        {moved && <li>The scenes get another order.</li>}
        {same > 0 && <li className="text-muted">{same === 1 ? "1 scene stays" : `${same} scenes stay`} exactly the same.</li>}
        {claims.map(({ id, says, reason }) => <li key={id}><span className="font-medium">Please check:</span> “{says}” {reason}</li>)}
      </ul>
      <p className={`mt-3 text-[13px] ${tooLong ? "font-medium text-brand" : "text-muted"}`}>
        {tooLong
          ? `The video would take about ${clock(seconds)}. At most 1:39 fits, so please ask for something shorter.`
          : clock(seconds) === clock(was) ? `It stays about ${clock(was)} long.` : `About ${clock(seconds)} long. Now it is ${clock(was)}.`}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">{children}</div>
    </div>
  );
}

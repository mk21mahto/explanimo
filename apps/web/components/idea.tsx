"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Angle, Message, Video } from "@explanimo/shared/video-rules";
import { dropDraft, keepDraft, readDraft } from "@/lib/draft";
import { Problem, send } from "@/lib/send";
import { newId } from "@/lib/video";
import { Button, LengthPicker } from "./ui";
import { VideoHeader } from "./video-header";

type Props = {
  accountId: string;
  /** A video that was started earlier, and its ideas. */
  saved?: { video: Video; messages: Message[] };
  defaultSeconds: Video["targetSeconds"];
  maxText: number;
};

/** The first step of a video: the topic on the left, three ideas on the right. A click on an idea starts the storyboard. */
export function Idea({ accountId, saved, defaultSeconds, maxText }: Props) {
  const router = useRouter();
  const [video, setVideo] = useState(saved?.video);
  const [topic, setTopic] = useState(saved?.video.idea.topic ?? "");
  const [angles, setAngles] = useState<Angle[]>(() => saved?.messages.findLast((message) => message.angles)?.angles ?? []);
  const [seconds, setSeconds] = useState(saved?.video.targetSeconds ?? defaultSeconds);
  /** "ideas" while Gemini is thinking, or the number of the idea that was clicked. */
  const [busy, setBusy] = useState<"ideas" | number>();
  const [problem, setProblem] = useState("");
  const request = useRef({ id: "", text: "" });

  const text = topic.trim();
  const tooLong = text.length > maxText;
  const again = angles.length > 0 && text === video?.idea.topic;

  // Brings back a text that could not be sent because the login had ended.
  useEffect(() => {
    const kept = readDraft(accountId, window.location.pathname);
    if (kept) setTopic(kept);
  }, [accountId]);

  async function run(kind: "ideas" | number, work: () => Promise<void>) {
    if (busy !== undefined) return;
    setBusy(kind);
    setProblem("");
    try {
      await work();
    } catch (error) {
      if (error instanceof Problem && error.signedOut) keepDraft(accountId, window.location.pathname, text);
      setProblem(error instanceof Problem ? error.message : "Something went wrong. Please try again.");
      setBusy(undefined);
    }
  }

  const ask = () => run("ideas", async () => {
    let current = video;
    // Another topic after the first ideas is another video. The one without a chosen idea never shows on the dashboard.
    if (!current || (angles.length > 0 && !again)) {
      // The same text keeps its request id, so trying again never makes a second video.
      if (request.current.text !== text) request.current = { id: newId() + newId(), text };
      current = (await send("POST", "/api/videos", { requestId: request.current.id, topic: text, targetSeconds: seconds })).video as Video;
      setVideo(current);
      setAngles([]);
      // From now on a reload opens this video.
      window.history.replaceState(null, "", `/videos/${current.id}/idea`);
    }
    const answer = await send("POST", `/api/videos/${current.id}/chat`, { text: again ? "Suggest others" : text });
    setVideo(answer.video);
    setAngles(answer.message.angles);
    dropDraft();
    setBusy(undefined);
  });

  const choose = (angle: Angle, index: number) => run(index, async () => {
    const path = `/api/videos/${video!.id}`;
    try {
      await send("PATCH", path, { title: angle.title, targetSeconds: seconds, lengthChosen: true, idea: { angle } });
      await send("POST", `${path}/storyboard`, {});
    } catch (error) {
      // Another tab was faster. The next page shows that storyboard.
      if (!(error instanceof Problem && (error.code === "job_running" || error.code === "wrong_status"))) throw error;
    }
    router.push(`/videos/${video!.id}/storyboard`);
  });

  return (
    <>
      <VideoHeader title="New video" step="Idea" />
      <div className="mt-6 grid flex-1 gap-8 lg:mt-10 lg:grid-cols-2 lg:gap-0">
        <form className="flex flex-col lg:pr-10" onSubmit={(event) => { event.preventDefault(); if (text && !tooLong) void ask(); }}>
          <label htmlFor="topic" className="font-display text-[22px] font-medium leading-tight tracking-tight">What should we make a video about?</label>
          <textarea id="topic" value={topic} onChange={(event) => setTopic(event.target.value)} readOnly={busy !== undefined}
            placeholder="For example: How does GPS know where I am?"
            className="mt-5 min-h-40 resize-none rounded-lg border border-line bg-field p-5 text-sm outline-none placeholder:text-muted focus:border-brand lg:min-h-56" />
          {tooLong && <p className="mt-2 text-[13px] font-medium text-brand">Your text is too long. At most {maxText.toLocaleString("en-US")} characters fit.</p>}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
            <LengthPicker value={seconds} onChange={(value) => setSeconds(value as Video["targetSeconds"])} unit="s" />
            <Button type="submit" className="max-sm:w-full" disabled={!text || tooLong || busy !== undefined}>
              {busy === "ideas" ? "One moment" : again ? "Give me other ideas" : "Give me ideas"}
            </Button>
          </div>
          {problem && <p role="alert" className="mt-4 text-[13px] font-medium text-brand">{problem}</p>}
        </form>

        <section aria-label="Three ideas" aria-live="polite" className="flex flex-col border-t border-line pt-6 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
          {busy === "ideas" ? (
            <p className="m-auto animate-pulse text-muted">Thinking of three ideas</p>
          ) : angles.length === 0 ? (
            <p className="m-auto text-muted">Your three ideas appear here.</p>
          ) : (
            <>
              <h2 className="text-[22px] leading-tight">Pick an idea</h2>
              <div className="mt-5 flex flex-col gap-3.5">
                {angles.map((angle, i) => (
                  <button key={i} type="button" disabled={busy !== undefined} onClick={() => choose(angle, i)}
                    className={`break-words rounded-lg border px-5 py-4 text-left ${busy === i ? "border-brand bg-field" : "border-line hover:border-brand hover:bg-field/60 disabled:opacity-50"}`}>
                    <span className="block font-display text-base font-medium">{angle.title}</span>
                    <span className="mt-1 block text-[13px]">{angle.hook}</span>
                    <span className="mt-1 block text-[13px] text-muted">{busy === i ? "Starting your storyboard" : angle.mainPoint}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { headphones } from "@/lib/sample-data";
import { useStudio, useVideo } from "@/lib/studio";
import { ChatBox } from "./chat-box";
import { Button, Dot, LengthPicker, PlayVoice } from "./ui";
import { VideoHeader } from "./video-header";

export function Idea({ id, show, topic }: { id: string; show?: string | string[]; topic?: string }) {
  const router = useRouter();
  const { update } = useStudio();
  const video = useVideo(id);
  const isNew = id === "new";

  const [draft, setDraft] = useState("");
  const [asked, setAsked] = useState(topic ?? (!isNew || show === "angles" ? video.topic : ""));
  const [replies, setReplies] = useState<string[]>([]);
  const [picked, setPicked] = useState(0);
  const [length, setLength] = useState(60);
  // Without AI, every new topic gets the same sample answer. The screen says so.
  const otherTopic = isNew && asked !== headphones.topic;

  function createStoryboard() {
    const target = isNew ? headphones.id : video.id;
    update(target, { status: "storyboard", title: video.angles[picked]?.title ?? video.title, when: "just now" });
    router.push(`/videos/${target}/storyboard`);
  }

  return (
    <>
      <VideoHeader video={isNew ? headphones : video} title={isNew ? "New video" : undefined} step="Idea" />
      <div className="mt-6 flex flex-1 flex-col gap-8 lg:mt-10 lg:flex-row lg:gap-10">
        <div className="flex min-w-0 flex-1 flex-col">
          {asked ? (
            <>
              <p className="ml-auto max-w-[85%] lg:max-w-[75%] rounded-lg bg-field px-5 py-3.5 text-[13px]">{asked}</p>
              <p className="my-6 text-[13px]">
                {otherTopic && "This is sample data, so the answer is about noise-cancelling headphones. "}
                Here are three ways to explain it. Pick one, or tell me what to change.
              </p>
              <div role="radiogroup" aria-label="Ways to explain it" className="flex flex-col gap-3.5">
                {video.angles.map((angle, i) => (
                  <label key={angle.title}
                    className={`flex cursor-pointer gap-x-2.5 rounded-lg border px-4 max-sm:flex-wrap lg:px-5 py-3.5 text-[13px] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand ${i === picked ? "border-brand bg-field/60" : "border-line hover:bg-field/60"}`}>
                    <input type="radio" name="angle" checked={i === picked} onChange={() => setPicked(i)} className="sr-only" />
                    <span className="flex h-6 items-center"><Dot on={i === picked} /></span>
                    <span className="flex-1">
                      <span className="block font-display text-[15px] font-medium leading-6">{angle.title}</span>
                      <span className="mt-0.5 block">{angle.hook}</span>
                      <span className="mt-1 block text-muted">{angle.point}</span>
                    </span>
                    <span className="leading-6 text-muted max-sm:w-full max-sm:pl-4">{angle.seconds} seconds</span>
                  </label>
                ))}
              </div>
              {replies.map((reply, i) => (
                <div key={i} className="mt-6 flex flex-col gap-3 text-[13px]">
                  <p className="ml-auto max-w-[85%] lg:max-w-[75%] rounded-lg bg-field px-5 py-3.5">{reply}</p>
                  <p>AI answers come with the storyboard step. Until then, these three ideas stay the same.</p>
                </div>
              ))}
              <div className="mb-8 mt-6">
                <Button look="link" className="!text-muted" onClick={() => setReplies([...replies, "Suggest others"])}>Suggest others</Button>
              </div>
              <div className="mt-auto">
                <ChatBox placeholder="Reply to Explanimo" onSend={(text) => setReplies([...replies, text])} />
              </div>
            </>
          ) : (
            <>
              <textarea value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={10000} aria-label="Your idea"
                placeholder="Type a topic, paste notes or ask for ideas"
                className="min-h-56 flex-1 lg:min-h-80 resize-none rounded-lg border border-line bg-field p-5 text-[13px] outline-none placeholder:text-muted focus:border-brand" />
              <div className="mt-5 flex items-center justify-between text-[13px] text-muted">
                {draft.length.toLocaleString("en-US")} / 10,000
                <Button look="plain" small onClick={() => setAsked(draft.trim() || headphones.topic)}>Give me ideas</Button>
              </div>
            </>
          )}
        </div>
        <aside className="flex shrink-0 flex-col border-t border-line pt-6 lg:w-[248px] lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0 text-[13px]">
          <h2 className="mb-2 font-sans tracking-normal">Length</h2>
          <LengthPicker value={length} onChange={setLength} unit="s" />
          <hr className="my-5 border-line" />
          <h2 className="mb-2 font-sans tracking-normal">Voice</h2>
          <div className="flex items-center justify-between rounded-lg border border-line py-1.5 pl-3.5 pr-1.5 lg:pr-3.5">Heart <PlayVoice /></div>
          <Button className="mt-8 w-full lg:mt-auto" onClick={createStoryboard}>Create storyboard</Button>
        </aside>
      </div>
    </>
  );
}

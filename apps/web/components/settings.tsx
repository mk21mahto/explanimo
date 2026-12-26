"use client";

import { useState, type ReactNode } from "react";
import { instagramName } from "@/lib/sample-data";
import { dropDraft } from "@/lib/draft";
import { useStudio } from "@/lib/studio";
import { Bar, Button, LengthPicker, PlayVoice } from "./ui";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-6 sm:flex lg:py-8">
      <h2 className="shrink-0 text-base max-sm:mb-4 sm:w-40 lg:w-[258px]">{title}</h2>
      <div className="min-w-0 flex-1">{children}</div>
    </section>
  );
}

function Usage({ text, value, children }: { text: string; value: number; children?: ReactNode }) {
  return (
    <div className="mt-6">
      <div className="mb-2 flex items-center justify-between gap-4">{text}{children}</div>
      <Bar value={value} label={text} />
    </div>
  );
}

export function Settings({ show, email }: { show?: string | string[]; email: string }) {
  const studio = useStudio();
  const [connectedHere, setConnectedHere] = useState(false);
  const connected = studio.connected && (show !== "not-connected" || connectedHere);
  const [length, setLength] = useState(60);
  const [words, setWords] = useState([["Kokoro", "ko-ko-ro"], ["GIF", "jif"]]);
  const [adding, setAdding] = useState(false);

  async function signOut() {
    const answer = await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    // 401 means the session had already ended.
    if (answer?.ok || answer?.status === 401) {
      dropDraft();
      window.location.assign("/login");
    } else studio.notify("You are still signed in. Please try signing out again.");
  }

  return (
    <div className="max-w-[745px]">
      <h1 className="mb-6 text-[32px] lg:text-[42px] leading-tight lg:mb-10">Settings</h1>

      <Section title="Instagram">
        {connected ? (
          <div className="flex items-center gap-3.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-full border border-line bg-field text-xs font-medium text-brand">EV</span>
            <div>{instagramName}<p className="text-[13px] text-muted">Connected, business account</p></div>
            <Button look="link" className="ml-auto !text-muted" onClick={() => { studio.setConnected(false); setConnectedHere(false); }}>Disconnect</Button>
          </div>
        ) : (
          <>
            Not connected
            <p className="mb-4 mt-3 leading-relaxed text-muted">You need a free business or creator account. Instagram opens its own sign-in page, so Explanimo never sees your password.</p>
            <Button onClick={() => { studio.setConnected(true); setConnectedHere(true); }}>Connect Instagram</Button>
          </>
        )}
      </Section>

      <Section title="New videos">
        <div className="flex items-center justify-between gap-x-4 gap-y-2 max-sm:flex-wrap max-sm:*:w-full">Length <LengthPicker value={length} onChange={setLength} unit=" seconds" /></div>
        <div className="mt-5 flex items-center justify-between">Voice <span className="flex items-center gap-3.5">Heart <PlayVoice /></span></div>
      </Section>

      <Section title="Pronunciation">
        <ul>{words.map(([word, say], i) => <li key={i} className="mb-3 border-b border-line pb-2">{word}, say {say}</li>)}</ul>
        {adding ? (
          <form className="flex gap-3" onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            setWords([...words, [String(form.get("word")).trim(), String(form.get("say")).trim()]]);
            setAdding(false);
          }}>
            <input name="word" required autoFocus pattern=".*\S.*" aria-label="Word" placeholder="Word" className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-field px-3 lg:h-9" />
            <input name="say" required pattern=".*\S.*" aria-label="How to say it" placeholder="How to say it" className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-field px-3 lg:h-9" />
            <Button type="submit" small className="!h-11 lg:!h-9">Add</Button>
          </form>
        ) : <Button look="link" className="mt-1" onClick={() => setAdding(true)}>Add a word</Button>}
      </Section>

      <Section title="Services">
        <div className="flex justify-between">AI writing <span className="text-[13px] text-muted">Working</span></div>
        <Usage text="Video creation, $1.20 of $5 this month" value={0.24} />
        <Usage text="File storage, 0.2 of 1 GB" value={0.2}>
          <Button look="link" onClick={() => studio.notify("These numbers are samples. There are no files to remove yet.")}>Free up space</Button>
        </Usage>
        <Usage text="Saved work, 0.1 of 0.5 GB" value={0.2} />
      </Section>

      <Section title="Bin">
        {studio.bin.length === 0 && <p className="text-muted">The bin is empty.</p>}
        <ul>
          {studio.bin.map((item) => (
            <li key={item.id} className="mb-3 flex items-center justify-between gap-4 border-b border-line pb-2 last:mb-0 last:border-0 last:pb-0">
              {item.title}, {item.daysLeft} days left
              <Button look="link" onClick={() => { studio.restore(item); studio.notify(`${item.title} is back in your videos.`); }}>Restore</Button>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Account">
        <div className="flex items-center justify-between gap-4"><span className="min-w-0 break-words">{email}</span> <Button look="link" className="!text-muted" onClick={signOut}>Sign out</Button></div>
      </Section>
    </div>
  );
}

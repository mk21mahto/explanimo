"use client";

import { ChevronDown, Search } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import firstVideo from "@/assets/first-video.webp";
import { statusNames, type Status, type Video } from "@/lib/sample-data";
import { useStudio } from "@/lib/studio";
import { clock, totalSeconds, videoLink } from "@/lib/video";
import { SceneArt } from "./scene-frame";
import { Button, Dialog, Dot, Menu } from "./ui";

export function Dashboard({ show }: { show?: string | string[] }) {
  const studio = useStudio();
  const router = useRouter();
  const problem = show === "problem";
  const videos = show === "empty" ? [] : studio.videos.map((video) =>
    problem && video.id === "inflation" ? { ...video, status: "needs_attention" as const } : video);

  const [topic, setTopic] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<Status | "all">("all");
  const [deleting, setDeleting] = useState<Video | undefined>(() => (problem ? videos.find(({ id }) => id === "inflation") : undefined));

  const failed = videos.find((video) => video.status === "needs_attention");
  const waiting = videos.find((video) => video.status === "storyboard");
  const notice = failed ?? waiting;
  const found = videos.filter((video) =>
    (status === "all" || video.status === status) && video.title.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <>
      <h1 className="text-[32px] lg:text-[42px] leading-tight">What do you want to explain?</h1>
      <form className="mt-4 flex w-full max-w-[580px] rounded-lg border border-line bg-field p-1 focus-within:border-brand"
        onSubmit={(event) => {
          event.preventDefault();
          router.push(`/videos/new/idea${topic.trim() ? `?topic=${encodeURIComponent(topic.trim())}` : ""}`);
        }}>
        <input value={topic} onChange={(event) => setTopic(event.target.value)} aria-label="Topic or question"
          placeholder="Type a topic or question" className="min-w-0 flex-1 bg-transparent px-3 sm:px-7 outline-none placeholder:text-muted" />
        <Button type="submit" small>New video</Button>
      </form>

      {notice && (
        <p className="mt-6 flex items-center gap-3 text-[13px] max-lg:[&>a]:py-2.5 text-muted">
          <Dot />
          {notice.title} {failed ? "could not be posted" : "is ready for your approval"}
          <Link href={videoLink(notice)} className="font-medium text-brand hover:underline">{failed ? "Fix it" : "Review"}</Link>
        </p>
      )}

      <hr className="mb-4 mt-6 lg:mt-10 border-line" />

      {videos.length === 0 ? (
        <>
          <p className="mt-3 text-[13px] text-muted">Your videos will appear here. Most take three steps: idea, storyboard, video.</p>
          <Image src={firstVideo} alt="" loading="eager" className="mt-7 w-full max-w-[660px] rounded-lg" />
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3.5">
            <h2 className="mr-auto text-[17px]">Your videos</h2>
            <label className="flex h-11 w-52 items-center gap-4 max-sm:order-1 max-sm:w-full lg:h-9 rounded-lg border border-line bg-field px-4 focus-within:border-brand">
              <Search size={14} aria-hidden />
              <input value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search videos" placeholder="Search videos"
                className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted" />
            </label>
            <div className="relative">
              <select value={status} onChange={(event) => setStatus(event.target.value as Status | "all")} aria-label="Status"
                className="h-11 appearance-none lg:h-9 rounded-lg border border-line bg-field pl-4 pr-9 text-[13px]">
                <option value="all">All statuses</option>
                {Object.entries(statusNames).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
              </select>
              <ChevronDown size={14} aria-hidden className="pointer-events-none absolute right-3.5 top-[15px] lg:top-[11px]" />
            </div>
          </div>
          <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:gap-7">
            {found.map((video) => <VideoCard key={video.id} video={video} onDelete={() => setDeleting(video)} />)}
          </ul>
          {found.length === 0 && <p className="mt-3 text-muted">No videos match. Try another word or status.</p>}
        </>
      )}

      {deleting && (
        <Dialog title="Move this video to the bin?" onClose={() => setDeleting(undefined)} actions={
          <>
            <Button look="plain" small onClick={() => setDeleting(undefined)}>Keep it</Button>
            <Button small onClick={() => { studio.moveToBin(deleting); setDeleting(undefined); }}>Move to bin</Button>
          </>
        }>
          You can restore it for 30 days. If it was posted, it stays on Instagram.
        </Dialog>
      )}
    </>
  );
}

function VideoCard({ video, onDelete }: { video: Video; onDelete: () => void }) {
  const { duplicate } = useStudio();
  return (
    <li className="relative rounded-[10px] border border-line transition-shadow hover:shadow-panel">
      <Link href={videoLink(video)} className="block overflow-hidden rounded-[9px]">
        <div className="grid aspect-[407/184] place-items-center overflow-hidden bg-field">
          {video.picture
            ? <Image src={video.picture} alt="" sizes="(width < 40rem) 100vw, 50vw" loading="eager" className="size-full object-cover" />
            : <SceneArt art={video.scenes[0]?.art ?? "blank"} className="h-3/4" />}
        </div>
        <div className="flex min-h-12 items-center gap-3 px-[18px] py-2 max-lg:flex-wrap max-lg:gap-y-1 max-lg:py-3 text-[13px] text-muted">
          <h3 className="mr-auto text-[15px] text-ink max-lg:w-full">{video.title}</h3>
          <span>{clock(totalSeconds(video.scenes))}</span>
          <span className="flex items-center gap-1.5 whitespace-nowrap font-medium text-ink/80">
            <Dot on={video.status === "storyboard" || video.status === "needs_attention"} />
            {statusNames[video.status]}
          </span>
          <span className="whitespace-nowrap">{video.when}</span>
        </div>
      </Link>
      <div className="absolute right-3 top-3">
        <Menu label={`Options for ${video.title}`} className="bg-white shadow-sm"
          items={[{ name: "Duplicate", run: () => duplicate(video) }, { name: "Delete", run: onDelete }]} />
      </div>
    </li>
  );
}

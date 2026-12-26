"use client";

import { ChevronDown, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { Video as SavedVideo } from "@explanimo/shared/video-rules";
import { statusNames, type Status, type Video } from "@/lib/sample-data";
import { savedLink, timeAgo } from "@/lib/video";
import { SceneArt } from "./scene-frame";
import { ButtonLink, Dot } from "./ui";

type Card = Pick<Video, "id" | "title" | "status" | "when"> & { link: string; picture?: string };

/** The person's own videos as cards. A finished one shows its first scene. */
const toCard = ({ id, title, status, versionId, updatedAt }: SavedVideo): Card => ({
  id, title, status: status === "publishing" ? "ready" : status, when: timeAgo(updatedAt), link: savedLink({ id, status }),
  ...(status === "ready" && versionId && { picture: `/api/versions/${versionId}/files/thumbnail.jpg` }),
});

export function Dashboard({ saved, approved }: { saved: SavedVideo[]; approved: string[] }) {
  const videos = saved.map(toCard);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<Status | "all">("all");

  const broken = videos.find(({ status }) => status === "needs_attention");
  const waiting = videos.find(({ id, status }) => status === "storyboard" && !approved.includes(id));
  const found = videos.filter((video) =>
    (status === "all" || video.status === status) && video.title.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <>
      <h1 className="text-[32px] lg:text-[42px] leading-tight">What do you want to explain?</h1>
      <ButtonLink href="/videos/new/idea" className="mt-6 self-start">New video</ButtonLink>

      {broken && (
        <p className="mt-6 flex items-center gap-3 text-[13px] max-lg:[&>a]:py-2.5 text-muted">
          <Dot />
          {broken.title} could not be finished
          <Link href={broken.link} className="font-medium text-brand hover:underline">Open</Link>
        </p>
      )}
      {waiting && (
        <p className="mt-6 flex items-center gap-3 text-[13px] max-lg:[&>a]:py-2.5 text-muted">
          <Dot />
          {waiting.title} is ready for your approval
          <Link href={waiting.link} className="font-medium text-brand hover:underline">Review</Link>
        </p>
      )}

      {videos.length > 0 && (
        <>
          <hr className="mb-4 mt-6 lg:mt-10 border-line" />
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
            {found.map((video) => <VideoCard key={video.id} video={video} />)}
          </ul>
          {found.length === 0 && <p className="mt-3 text-muted">No videos match. Try another word or status.</p>}
        </>
      )}
    </>
  );
}

function VideoCard({ video }: { video: Card }) {
  return (
    <li className="relative rounded-[10px] border border-line transition-shadow hover:shadow-panel">
      <Link href={video.link} className="block overflow-hidden rounded-[9px]">
        <div className="relative grid aspect-[407/184] place-items-center overflow-hidden bg-field">
          {video.picture
            // The picture is private and small, so Next.js does not need to change it.
            ? <img src={video.picture} alt="" className="absolute inset-0 size-full object-cover object-[50%_43%]" />
            : <SceneArt art="blank" className="h-3/4" />}
        </div>
        <div className="flex min-h-12 items-center gap-3 px-[18px] py-2 max-lg:flex-wrap max-lg:gap-y-1 max-lg:py-3 text-[13px] text-muted">
          <h3 className="mr-auto text-[15px] text-ink max-lg:w-full">{video.title}</h3>
          <span className="flex items-center gap-1.5 whitespace-nowrap font-medium text-ink/80">
            <Dot on={video.status === "storyboard"} />
            {statusNames[video.status]}
          </span>
          <span className="whitespace-nowrap">{video.when}</span>
        </div>
      </Link>
    </li>
  );
}

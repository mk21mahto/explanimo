"use client";

// Keeps the sample data while the user clicks around. Reloading the page starts again.
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { headphones, sampleBin, sampleVideos, type Video } from "./sample-data";
import { newId } from "./video";

type BinItem = { id: string; title: string; daysLeft: number; video?: Video };

function useStudioState() {
  const [videos, setVideos] = useState(sampleVideos);
  const [bin, setBin] = useState<BinItem[]>(sampleBin);
  const [connected, setConnected] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 4000);
    return () => clearTimeout(timer);
  }, [message]);

  return {
    videos,
    bin,
    connected,
    setConnected,
    message,
    notify: setMessage,
    /** Changes a video, and adds the new one to the dashboard the first time. */
    update(id: string, change: Partial<Video>) {
      setVideos((all) =>
        all.some((video) => video.id === id)
          ? all.map((video) => (video.id === id ? { ...video, ...change } : video))
          : [{ ...headphones, ...change }, ...all],
      );
    },
    duplicate(video: Video) {
      const copy: Video = { ...video, id: newId(), title: `${video.title} (copy)`, status: "idea", when: "just now" };
      setVideos((all) => [copy, ...all]);
    },
    moveToBin(video: Video) {
      setVideos((all) => all.filter(({ id }) => id !== video.id));
      setBin((all) => [{ id: video.id, title: video.title, daysLeft: 30, video }, ...all]);
    },
    restore(item: BinItem) {
      setBin((all) => all.filter(({ id }) => id !== item.id));
      const video = item.video ?? { ...headphones, id: item.id, title: item.title, topic: item.title, status: "idea" as const };
      setVideos((all) => [video, ...all]);
    },
  };
}

const StudioContext = createContext<ReturnType<typeof useStudioState> | null>(null);

export function StudioProvider({ children }: { children: ReactNode }) {
  const studio = useStudioState();
  return (
    <StudioContext value={studio}>
      {children}
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex justify-center lg:inset-x-0 lg:bottom-8">
        {studio.message && <p className="rounded-lg bg-ink px-4 py-3 text-white shadow-panel">{studio.message}</p>}
      </div>
    </StudioContext>
  );
}

export function useStudio() {
  const studio = useContext(StudioContext);
  if (!studio) throw new Error("useStudio needs StudioProvider");
  return studio;
}

/** The video with this id. An unknown id shows the sample new video. */
export function useVideo(id: string) {
  return useStudio().videos.find((video) => video.id === id) ?? headphones;
}

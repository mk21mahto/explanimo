import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Video } from "@/lib/sample-data";

type Step = "Idea" | "Storyboard" | "Video" | "Post";

/** The title and the four steps on top of every video screen. */
export function VideoHeader({ video, title = video.title, step, children }: { video: Video; title?: string; step: Step; children?: ReactNode }) {
  const steps: Record<Step, string> = {
    Idea: "idea",
    Storyboard: "storyboard",
    Video: video.status === "creating" ? "creating" : "review",
    Post: "publish",
  };
  return (
    <header className="flex items-center gap-5 border-b border-line pb-5">
      <Link href="/" className="flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink"><ArrowLeft size={14} aria-hidden /> Videos</Link>
      <span aria-hidden className="h-4 w-px bg-line" />
      <h1 className="text-[17px]">{title}</h1>
      {children}
      <nav aria-label="Steps" className="ml-auto flex gap-7 text-[13px]">
        {(Object.keys(steps) as Step[]).map((name) => (
          <Link key={name} href={`/videos/${video.id}/${steps[name]}`} aria-current={name === step ? "step" : undefined}
            className={`border-b-2 pb-1 ${name === step ? "border-brand font-medium text-brand" : "border-transparent text-muted hover:text-ink"}`}>
            {name}
          </Link>
        ))}
      </nav>
    </header>
  );
}

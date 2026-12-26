import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Video } from "@/lib/sample-data";

type Step = "Idea" | "Storyboard" | "Video" | "Post";

/** The title and the four steps on top of every video screen. Without a sample video, the other steps cannot be opened yet. */
export function VideoHeader({ video, title = video?.title, step, children }: { video?: Video; title?: string; step: Step; children?: ReactNode }) {
  const steps: Record<Step, string> = {
    Idea: "idea",
    Storyboard: "storyboard",
    Video: video?.status === "creating" ? "creating" : "review",
    Post: "publish",
  };
  return (
    <header className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-line pb-4 lg:flex-nowrap lg:pb-5">
      <Link href="/" className="flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink max-lg:-ml-3 max-lg:-mr-4 max-lg:size-10 max-lg:justify-center"><ArrowLeft aria-hidden className="size-[18px] lg:size-3.5" /> <span className="max-lg:sr-only">Videos</span></Link>
      <span aria-hidden className="hidden h-4 w-px bg-line lg:block" />
      <h1 className="text-[17px] max-lg:min-w-0 max-lg:flex-1 max-lg:text-xl">{title}</h1>
      <div className="flex items-center gap-4 empty:hidden lg:contents">{children}</div>
      <nav aria-label="Steps" className="flex text-[13px] max-lg:w-full max-lg:justify-between sm:max-lg:justify-start sm:gap-7 lg:ml-auto">
        {(Object.keys(steps) as Step[]).map((name) => !video ? (
          <span key={name} aria-current={name === step ? "step" : undefined}
            className={`border-b-2 pb-1 max-lg:pt-3 ${name === step ? "border-brand font-medium text-brand" : "border-transparent text-muted"}`}>
            {name}
          </span>
        ) : (
          <Link key={name} href={`/videos/${video.id}/${steps[name]}`} aria-current={name === step ? "step" : undefined}
            className={`border-b-2 pb-1 max-lg:pt-3 ${name === step ? "border-brand font-medium text-brand" : "border-transparent text-muted hover:text-ink"}`}>
            {name}
          </Link>
        ))}
      </nav>
    </header>
  );
}

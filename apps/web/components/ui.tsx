"use client";

import { MoreHorizontal, Play } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { useStudio } from "@/lib/studio";

const looks = {
  main: "bg-brand text-white hover:bg-brand/90 disabled:bg-field disabled:text-muted disabled:border disabled:border-line",
  plain: "border border-line bg-white text-ink hover:bg-field",
  link: "text-brand hover:underline underline-offset-4",
  quiet: "text-muted underline underline-offset-4 hover:text-ink",
};
type Look = keyof typeof looks;
type ButtonStyle = { look?: Look; small?: boolean; className?: string };
/** Also for a plain link to a file, which must not go through Next.js. */
export const buttonClass = ({ look = "main", small, className = "" }: ButtonStyle) => {
  const size = look === "link" || look === "quiet" ? "max-lg:min-h-10" : small ? "h-10 px-5 lg:h-8" : "h-11 px-7";
  return `inline-flex shrink-0 items-center justify-center rounded-lg text-[13px] font-medium ${size} ${looks[look]} ${className}`;
};

export function Button({ look, small, className, ...props }: ComponentProps<"button"> & ButtonStyle) {
  return <button type="button" className={buttonClass({ look, small, className })} {...props} />;
}

export function ButtonLink({ look, small, className, ...props }: ComponentProps<typeof Link> & ButtonStyle) {
  return <Link className={buttonClass({ look, small, className })} {...props} />;
}

export function Dot({ on = true }: { on?: boolean }) {
  return <span aria-hidden className={`inline-block size-1.5 shrink-0 rounded-full ${on ? "bg-brand" : "bg-slate-400"}`} />;
}

export function Bar({ value, label }: { value: number; label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(value * 100)} className="h-1 overflow-hidden rounded-full bg-line">
      <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${value * 100}%` }} />
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (on: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={`relative h-[22px] w-10 shrink-0 rounded-full p-0.5 after:absolute after:-inset-2.5 transition-colors ${on ? "bg-brand" : "bg-slate-300"}`}>
      <span className={`block size-[18px] rounded-full bg-white transition-transform ${on ? "translate-x-[18px]" : ""}`} />
    </button>
  );
}

export function LengthPicker({ value, onChange, unit }: { value: number; onChange: (seconds: number) => void; unit: string }) {
  return (
    <div role="group" aria-label="Length" className="grid grid-cols-3 rounded-lg border border-line bg-field p-1">
      {[30, 60, 90].map((seconds) => (
        <button key={seconds} type="button" aria-pressed={value === seconds} onClick={() => onChange(seconds)}
          className={`rounded-md px-3.5 py-2.5 text-[13px] lg:py-1.5 ${value === seconds ? "bg-white font-medium shadow-sm" : "text-muted"}`}>
          {seconds}{unit}
        </button>
      ))}
    </div>
  );
}

export function PlayVoice() {
  const { notify } = useStudio();
  return (
    <button type="button" aria-label="Play the Heart voice" onClick={() => notify("The voice sample comes with the voice step.")}
      className="grid size-10 shrink-0 place-items-center rounded-full bg-field hover:bg-line lg:size-7">
      <Play size={12} />
    </button>
  );
}

export function Menu({ label, items, className = "" }: { label: string; className?: string; items: { name: string; run: () => void }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative" onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}>
      <button type="button" aria-label={label} aria-expanded={open}
        onClick={(event) => { event.currentTarget.focus(); setOpen(!open); }}
        className={`grid size-10 place-items-center rounded-full lg:size-7 ${className}`}>
        <MoreHorizontal size={14} />
      </button>
      {open && (
        <ul className="absolute right-0 top-11 lg:top-9 z-20 w-32 rounded-lg border border-line bg-white py-1.5 shadow-panel">
          {items.map(({ name, run }) => (
            <li key={name}>
              {/* Keeps focus in the menu, because Safari does not focus buttons on click. */}
              <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => { setOpen(false); run(); }}
                className="w-full px-3.5 py-2.5 text-left lg:py-1.5 text-[13px] hover:bg-field">
                {name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Dialog({ title, children, actions, onClose }: { title: string; children: ReactNode; actions: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title} className="m-auto w-[440px] max-w-[calc(100vw-2rem)] rounded-2xl p-6 sm:p-8 text-ink shadow-2xl">
      <h2 className="text-lg">{title}</h2>
      <div className="mt-2 leading-relaxed text-muted">{children}</div>
      <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">{actions}</div>
    </dialog>
  );
}

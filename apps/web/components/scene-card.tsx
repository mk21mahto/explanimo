"use client";

import { GripVertical } from "lucide-react";
import { useState, type ReactNode } from "react";
import { maxHeading, maxNarration } from "@explanimo/shared/version-rules";
import { Button, Dot, Menu } from "./ui";

export type Card = {
  id: string;
  title: string;
  narration: string;
  moves: string;
  seconds: number;
  picture: ReactNode;
  claims: { id: string; text?: string }[];
};

type Props = {
  cards: Card[];
  /** An approved storyboard can only be read. */
  locked?: boolean;
  onMove: (from: number, to: number) => void;
  onDuplicate?: (index: number) => void;
  onDelete: (index: number) => void;
  onNarration: (index: number, text: string) => void;
  /** Without it, the on-screen text cannot be typed over. */
  onTitle?: (index: number, text: string) => void;
  onChecked: (index: number, claimId: string) => void;
};

/** The scenes of a storyboard, one card each. */
export function SceneCards({ cards, locked, onMove, onDuplicate, onDelete, onNarration, onTitle, onChecked }: Props) {
  const [dragged, setDragged] = useState<number>();
  return (
    <ol className="flex flex-col gap-5">
      {cards.map((card, i) => (
        <li key={card.id} onDragOver={(event) => dragged !== undefined && event.preventDefault()}
          onDrop={() => { if (dragged !== undefined && dragged !== i) onMove(dragged, i); setDragged(undefined); }}
          className={`flex gap-5 rounded-lg border border-line p-5 max-sm:grid max-sm:grid-cols-[auto_minmax(0,1fr)] max-sm:gap-x-3.5 max-sm:gap-y-2 max-sm:p-3.5 ${dragged === i ? "opacity-50" : ""}`}>
          <div draggable={!locked} onDragStart={() => setDragged(i)} onDragEnd={() => setDragged(undefined)} title={locked ? undefined : "Drag to move"}
            className={`flex w-5 shrink-0 flex-col max-sm:hidden items-center gap-1.5 text-[13px] ${locked ? "" : "cursor-grab"}`}>
            {!locked && <GripVertical size={14} aria-hidden className="text-muted" />}{i + 1}
          </div>
          {card.picture}
          <div className="flex min-w-0 flex-1 flex-col text-[13px] max-sm:contents">
            <div className="flex items-center gap-3 text-[13px] text-muted max-sm:items-start">
              <p className="mr-auto max-sm:pt-2.5">
                {onTitle && !locked
                  ? <><span className="sm:hidden">Scene {i + 1}</span><span className="max-sm:hidden">On-screen text</span></>
                  : <><span className="sm:hidden">{i + 1}. </span><span className="max-sm:hidden">On-screen: </span><strong className="font-medium text-ink">{card.title}</strong></>}
              </p>
              <span className="whitespace-nowrap max-sm:leading-10">{card.seconds} s</span>
              {!locked && (
                <Menu label={`Options for scene ${i + 1}`} className="hover:bg-field max-sm:-mr-2" items={[
                  ...(i > 0 ? [{ name: "Move up", run: () => onMove(i, i - 1) }] : []),
                  ...(i < cards.length - 1 ? [{ name: "Move down", run: () => onMove(i, i + 1) }] : []),
                  ...(onDuplicate ? [{ name: "Duplicate", run: () => onDuplicate(i) }] : []),
                  ...(cards.length > 1 ? [{ name: "Delete", run: () => onDelete(i) }] : []),
                ]} />
              )}
            </div>
            {onTitle && !locked && (
              <input value={card.title} maxLength={maxHeading} onChange={(event) => onTitle(i, event.target.value)} aria-label={`On-screen text of scene ${i + 1}`}
                className="-mx-2 rounded-md px-2 py-1 font-medium outline-none hover:bg-field focus:bg-field max-sm:order-1 max-sm:col-span-2 max-sm:mx-0 max-sm:bg-field max-sm:py-2" />
            )}
            <textarea id={`narration-${card.id}`} rows={2} value={card.narration} readOnly={locked} maxLength={maxNarration} aria-label={`Narration of scene ${i + 1}`}
              onChange={(event) => onNarration(i, event.target.value)}
              className={`-mx-2 mt-1 resize-none max-sm:order-1 max-sm:col-span-2 max-sm:mx-0 max-sm:bg-field max-lg:!text-[16px] rounded-md px-2 py-1.5 text-sm leading-relaxed outline-none field-sizing-content ${locked ? "" : "hover:bg-field focus:bg-field"}`} />
            <p className="mt-auto pt-2 text-[13px] text-muted">Moves: {card.moves}</p>
            {!locked && card.claims.map((claim) => (
              <div key={claim.id} className="mt-3 flex flex-wrap items-center gap-x-4 border-t border-line pt-3 text-[13px] max-sm:order-2 max-sm:col-span-2 max-sm:mt-1">
                <span className={`mr-auto flex items-center gap-2 ${claim.text ? "w-full" : ""}`}><Dot /> Check this claim</span>
                {claim.text && <p className="w-full break-words py-1 text-muted">{claim.text}</p>}
                <Button look="link" onClick={() => onChecked(i, claim.id)}>Mark as checked</Button>
                <Button look="quiet" onClick={() => document.getElementById(`narration-${card.id}`)?.focus()}>Edit</Button>
              </div>
            ))}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** The bar with the length and the main button. On phones it stays at the bottom of the screen. */
export function StoryboardTotals({ scenes, seconds, open, note, children }: { scenes: number; seconds: number; open: number; note?: string; children: ReactNode }) {
  return (
    <div className="max-sm:!-mb-6 sm:max-lg:!-mb-8 max-lg:rounded-b-2xl max-lg:sticky max-lg:bottom-0 max-lg:z-10 max-lg:-mx-4 max-lg:border-t max-lg:border-line max-lg:bg-white max-lg:px-4 max-lg:py-3 sm:max-lg:-mx-8 sm:max-lg:px-8 max-lg:flex max-lg:items-center max-lg:justify-between max-lg:gap-4">
      <div>
        <p>{scenes} {scenes === 1 ? "scene" : "scenes"}, about {seconds} seconds</p>
        {note && <p className="mt-1 text-[13px] text-muted">{note}</p>}
        <p className="mt-1 flex lg:mb-4 lg:mt-1.5 items-center gap-2 text-[13px] text-muted">
          <Dot on={open > 0} /> {open ? `${claimCount(open)} to check` : "All claims checked"}
        </p>
      </div>
      {children}
    </div>
  );
}

export const claimCount = (open: number) => `${open} claim${open === 1 ? "" : "s"}`;

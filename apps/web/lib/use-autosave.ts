"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { Version, VersionContent } from "@explanimo/shared/version-rules";
import { Autosave, keepEdits } from "./autosave";
import { send } from "./send";

const tools = { send, storage: () => localStorage };
/** One for each version in this tab. Going back in the browser can show an older copy of the page, and a save may still be on its way. */
const all = new Map<string, Autosave>();

function autosaveFor(version: Version) {
  // The server draws the page for everybody, so it remembers nothing.
  if (typeof window === "undefined") return new Autosave(version, tools);
  const known = all.get(version.id);
  const lockedElsewhere = version.state === "locked" && !known?.locked;
  if (known && !known.stopped && !lockedElsewhere && (known.pending || known.saveNumber >= version.saveNumber)) return known;
  const fresh = new Autosave(version, tools);
  all.set(version.id, fresh);
  return fresh;
}

export function useAutosave(version: Version) {
  const [saver] = useState(() => autosaveFor(version));
  const state = useSyncExternalStore(saver.subscribe, saver.read, saver.read);
  useEffect(() => {
    saver.open();
    return () => saver.leave();
  }, [saver]);
  return { saver, ...state };
}

/** Hands edits over to an editable copy, which then opens with them. */
export const handOver = (copy: Version, content: VersionContent) => keepEdits(tools.storage, copy.id, { by: "copy", saveNumber: copy.saveNumber, content });

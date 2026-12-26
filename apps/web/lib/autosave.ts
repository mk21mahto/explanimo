import type { Version, VersionContent } from "@explanimo/shared/version-rules";
import { Problem, type send } from "./send";

type State = {
  content: VersionContent;
  status: "saved" | "waiting" | "conflict";
  problem?: string;
  /** Edits from an earlier visit that do not fit the version on the server. The person decides about them. */
  offered?: VersionContent;
};
/** What waits in the browser. `sending` was on its way, and nobody knows yet whether it arrived. */
type Kept = { by: string; saveNumber: number; content: VersionContent; sending?: VersionContent };
type Tools = { send: typeof send; storage: () => Pick<Storage, "getItem" | "setItem" | "removeItem"> };

const key = (id: string) => `explanimo-edits-${id}`;

/** Compares two contents. The server may give the fields back in another order. */
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  const names = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...names].every((name) => same(a[name as keyof typeof a], b[name as keyof typeof b]));
}

/** Keeps the edits for the next visit of this version, whichever component wrote them. */
export function keepEdits(storage: Tools["storage"], id: string, kept: Kept) {
  try {
    storage().setItem(key(id), JSON.stringify(kept));
  } catch {
    // Then the edits only live on this page.
  }
}

/**
 * Saves the content of one version by itself, at most once a second.
 * Edits stay in the browser's own storage until the server has them.
 */
export class Autosave {
  private state: State;
  private saved: { saveNumber: number; content: VersionContent };
  /** Sent without a clear answer. Exactly this goes first again, because the server knows the same save when it comes twice. */
  private sending?: VersionContent;
  private running?: Promise<boolean>;
  private timer?: ReturnType<typeof setTimeout>;
  private opened = false;
  private left = false;
  private listeners = new Set<() => void>();
  private readonly name = Math.random().toString(36).slice(2);
  readonly id: string;
  locked: boolean;
  private readonly tools: Tools;

  constructor(version: Version, tools: Tools) {
    const content = { scenes: version.scenes, claims: version.claims };
    this.id = version.id;
    this.locked = version.state === "locked";
    this.tools = tools;
    this.saved = { saveNumber: version.saveNumber, content };
    this.state = { content, status: "saved" };
  }

  read = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  private set(change: Partial<State>) {
    this.state = { ...this.state, ...change };
    for (const listener of this.listeners) listener();
  }

  get saveNumber() {
    return this.saved.saveNumber;
  }
  get pending() {
    return this.sending !== undefined || this.state.content !== this.saved.content;
  }
  get stopped() {
    return this.state.status === "conflict";
  }

  /** The page is on screen. The first time, edits from an earlier visit come back. */
  open() {
    this.left = false;
    if (this.opened) return;
    this.opened = true;
    const kept = this.readKept();
    if (!kept) return;
    const { saveNumber, content } = this.saved;
    const before = !this.locked && kept.saveNumber === saveNumber;
    // The save that was on its way did arrive, so what was typed after it goes on top.
    const arrived = !this.locked && kept.saveNumber + 1 === saveNumber && kept.sending !== undefined && same(kept.sending, content);
    if (same(kept.content, content) && !(before && kept.sending)) return this.remove();
    if (!before && !arrived) return this.set({ offered: kept.content });
    if (before) this.sending = kept.sending;
    this.change(kept.content);
  }

  /** The person goes to another page. What still waits is sent now. */
  leave() {
    this.left = true;
    if (!this.state.offered) void this.saveAll();
  }

  change(content: VersionContent) {
    if (this.stopped || this.locked || this.state.offered) return;
    this.set({ content, status: "waiting" });
    this.keep();
    this.later(1000);
  }

  /** Puts the offered edits in place of what the server has. */
  useOffered() {
    const { offered } = this.state;
    if (!offered) return;
    this.set({ offered: undefined });
    this.change(offered);
  }
  dropOffered() {
    this.remove();
    this.set({ offered: undefined });
  }

  /** A newer version exists, so nothing more is sent from here. The edits stay in the browser. */
  conflict(problem: string) {
    clearTimeout(this.timer);
    this.set({ status: "conflict", problem });
    this.keep();
  }

  /** Leaves the edits in the browser, where the next visit finds them. */
  keep() {
    if (this.pending) keepEdits(this.tools.storage, this.id, { by: this.name, ...this.saved, content: this.state.content, sending: this.sending });
    else if (this.readKept()?.by === this.name) this.remove();
  }

  /** Saves everything now. The answer says whether all of it reached the server. */
  async saveAll(): Promise<boolean> {
    while (this.pending) if (!(await this.save())) return false;
    return !this.stopped;
  }

  private later(ms: number) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.save(), ms);
  }

  private async save(): Promise<boolean> {
    clearTimeout(this.timer);
    if (this.running) await this.running;
    if (this.stopped) return false;
    if (!this.pending) return true;
    // Somebody else may have started a save while this one was waiting.
    if (this.running) return this.save();
    this.running = this.sendOnce();
    const worked = await this.running;
    this.running = undefined;
    if (worked && this.pending && !this.left) this.later(1000);
    return worked;
  }

  private async sendOnce(): Promise<boolean> {
    const next = (this.sending ??= this.state.content);
    this.keep();
    try {
      const { saveNumber } = await this.tools.send("PATCH", `/api/versions/${this.id}`, { saveNumber: this.saved.saveNumber, set: next });
      this.saved = { saveNumber, content: next };
      this.sending = undefined;
      this.keep();
      this.set({ status: this.pending ? "waiting" : "saved", problem: undefined });
      return true;
    } catch (error) {
      const known = error instanceof Problem ? error : undefined;
      if (known?.code === "save_conflict" || known?.code === "version_locked") {
        this.conflict(known.message);
        return false;
      }
      // Input that was refused was surely not saved, and stays refused. Everything else may work a little later.
      const refused = known?.code === "invalid_request";
      if (refused) this.sending = undefined;
      this.keep();
      this.set({ status: "waiting", problem: known?.message ?? "Something went wrong. Please try again." });
      if (!this.left && !known?.signedOut && !refused) this.later(10_000);
      return false;
    }
  }

  private readKept(): Kept | undefined {
    try {
      const kept = JSON.parse(this.tools.storage().getItem(key(this.id)) ?? "null");
      return Array.isArray(kept?.content?.scenes) && Array.isArray(kept.content.claims) ? kept : undefined;
    } catch {
      return undefined;
    }
  }
  private remove() {
    try {
      this.tools.storage().removeItem(key(this.id));
    } catch {
      // Nothing was kept.
    }
  }
}

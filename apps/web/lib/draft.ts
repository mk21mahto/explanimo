// Keeps a text for the next page in this browser tab. It is not in the address, because long addresses fail.
const key = "explanimo-draft";

export function keepDraft(accountId: string, path: string, text: string) {
  try {
    sessionStorage.setItem(key, JSON.stringify({ accountId, path, text }));
  } catch {
    // Without storage the next page simply starts empty.
  }
}

/** The text that this account kept for this page. Somebody else who logs in on the same tab never gets it. */
export function readDraft(accountId: string, path: string): string {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key) ?? "null");
    return draft?.accountId === accountId && draft.path === path && typeof draft.text === "string" ? draft.text : "";
  } catch {
    return "";
  }
}

export function dropDraft() {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // Nothing was kept.
  }
}

/** A file name that every computer and phone accepts, made from the title of a video and the day it was made. */
export function videoFileName(title: string, made: Date, timeZone: string) {
  // Some systems refuse these characters. Half an emoji cannot be sent, and a dot in front would hide the file.
  const cleaned = title.replace(/[\p{Cc}\p{Cs}\p{Bidi_Control}/\\:*?"<>|]+/gu, " ").replace(/\s+/g, " ").replace(/^[. ]+/, "");
  const short = [...cleaned].slice(0, 60).join("").replace(/[. ]+$/, "");
  // Canada writes dates as 2026-12-26.
  return `${short || "Video"} ${new Intl.DateTimeFormat("en-CA", { timeZone, dateStyle: "short" }).format(made)}.mp4`;
}

/** The header that makes a browser save a file under this name. Headers allow only simple letters, so the real name is encoded. */
export function saveAs(name: string) {
  const simple = name.replace(/[^\x20-\x7e]|["\\%]/g, "_");
  const encoded = encodeURIComponent(name).replace(/['()*]/g, (letter) => `%${letter.charCodeAt(0).toString(16).toUpperCase()}`);
  return `attachment; filename="${simple}"; filename*=UTF-8''${encoded}`;
}

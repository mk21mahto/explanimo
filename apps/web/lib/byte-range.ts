/**
 * Reads a Range header such as "bytes=100-199". Players ask for parts of a video, and Safari plays nothing without them.
 * `undefined` means the whole file, and "outside" a part that does not exist.
 */
export function byteRange(header: string | null, size: number): { start: number; end: number } | "outside" | undefined {
  const [, from, to] = /^bytes=(\d*)-(\d*)$/.exec(header?.trim() ?? "") ?? [];
  if (from === undefined || to === undefined || (!from && !to)) return undefined;
  // "-500" means the last 500 bytes.
  const start = from ? Number(from) : Math.max(0, size - Number(to));
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1;
  if (from && to && Number(to) < start) return undefined;
  return start <= end ? { start, end } : "outside";
}

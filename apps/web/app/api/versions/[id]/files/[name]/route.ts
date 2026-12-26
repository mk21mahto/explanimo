import { Readable } from "node:stream";
import type { ReadableStream } from "node:stream/web";
import { openFile } from "@explanimo/shared/files";
import { findVersion } from "@explanimo/shared/storyboards";
import { ApiError, signedIn } from "@/lib/api";
import { byteRange } from "@/lib/byte-range";

/** The finished video or its thumbnail, or a part of it. Only the owner gets it. */
export const GET = signedIn(async (request, account, { params }: RouteContext<"/api/versions/[id]/files/[name]">) => {
  const { id, name } = await params;
  const result = (await findVersion(account._id, id))?.version.result;
  const [saved, type] = name === "video.mp4" ? [result?.videoFile, "video/mp4"] : name === "thumbnail.jpg" ? [result?.thumbnailFile, "image/jpeg"] : [];
  const file = saved && (await openFile(saved));
  if (!file || !type) throw new ApiError("not_found");

  const range = byteRange(request.headers.get("range"), file.size);
  if (range === "outside") return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${file.size}` } });
  const length = range ? range.end - range.start + 1 : file.size;
  return new Response(Readable.toWeb(file.read(range)) as ReadableStream as BodyInit, {
    status: range ? 206 : 200,
    headers: {
      "Content-Type": type, "Content-Length": String(length), "Accept-Ranges": "bytes",
      ...(range && { "Content-Range": `bytes ${range.start}-${range.end}/${file.size}` }),
    },
  });
});

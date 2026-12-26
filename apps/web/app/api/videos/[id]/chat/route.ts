import { NextResponse } from "next/server";
import { IdeaProblem, suggestIdeas } from "@explanimo/services/ideas";
import { chatRequest } from "@explanimo/shared/video-rules";
import { changeTopic, findVideo, ideaMessages, listVideos, saveIdeaAnswer, toMessage, toVideo } from "@explanimo/shared/videos";
import { ApiError, logError, readBody, signedIn } from "@/lib/api";

/**
 * The idea chat. Every answer brings three ideas, based on what the person typed.
 * Until the first answer is saved, the text is the topic itself. Later texts are replies.
 */
export const POST = signedIn(async (request, account, { params }: RouteContext<"/api/videos/[id]/chat">) => {
  const { text } = await readBody(request, chatRequest);
  let video = await findVideo(account._id, (await params).id);
  if (!video) throw new ApiError("not_found");
  if (video.status !== "idea") throw new ApiError("wrong_status");

  const [history, others] = await Promise.all([ideaMessages(video._id), listVideos(account._id)]);
  if (!history.length && text !== video.idea.topic) {
    video = await changeTopic(video, text);
    if (!video) throw new ApiError("wrong_status");
  }
  // A long chat loses its oldest messages, but never the topic.
  const { topic } = video.idea;
  const start = history.length && history[0]!.text !== topic ? [{ role: "user" as const, text: topic }] : [];
  const { _id: videoId } = video;
  try {
    const answer = await suggestIdeas({
      apiKey: process.env.GEMINI_API_KEY?.trim() ?? "",
      messages: [...start, ...history, { role: "user", text }],
      earlierVideos: others.flatMap(({ _id, idea }) => (idea.angle && !_id.equals(videoId) ? [idea.angle.title] : [])),
    });
    return NextResponse.json({ message: toMessage(await saveIdeaAnswer(videoId, text, answer)), video: toVideo(video) });
  } catch (error) {
    if (!(error instanceof IdeaProblem)) throw error;
    if (error.code !== "declined") logError("Gemini ideas", error.cause);
    throw new ApiError(error.code, error.code === "declined" ? {} : { service: "gemini", resetsAt: error.resetsAt });
  }
});

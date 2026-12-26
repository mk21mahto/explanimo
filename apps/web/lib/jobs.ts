import "server-only";
import type { WithId } from "mongodb";
import type { JobRecord } from "@explanimo/shared/database";
import { toError } from "./api";

/** A job as the browser sees it. */
export function toJob({ _id, kind, state, error, currentStep, sceneProgress, rendered }: WithId<JobRecord>) {
  const service = error?.code.startsWith("service") ? { service: "gemini" as const } : {};
  return {
    id: _id.toHexString(), kind, state,
    ...(kind === "make_video" && { currentStep, sceneProgress, rendered }),
    error: error ? toError({ code: error.code, details: { ...service, ...(error.resetsAt && { resetsAt: error.resetsAt }) } }) : null,
  };
}
export type Job = ReturnType<typeof toJob>;

import { ApiError, FinishReason, GoogleGenAI, type Content, type GenerateContentResponseUsageMetadata, type ThinkingLevel } from "@google/genai";
import { z } from "zod";

/** The planned model first, then the older one that takes over while the first is overloaded. */
export const geminiModels = ["gemini-3.8-flash", "gemini-3.5-flash"];

export type Usage = { inputTokens: number; outputTokens: number };
export type Answer<T> = { value: T; text: string; model: string; usage: Usage };

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const busy = (error: unknown) =>
  (error instanceof ApiError && error.status >= 500) || (error instanceof Error && /timeout|timed out|abort|fetch failed|\bterminated|incomplete json/i.test(`${error.name} ${error.message}`));

/** The free plan allows few requests a day for each model. Waiting does not help, but the next model has its own limit. */
const usedUp = (error: unknown) => error instanceof ApiError && error.status === 429;

/** Google refused the topic itself, so asking again with the same words is no use. */
export class RefusedError extends Error {}
const refusals: unknown[] = [FinishReason.SAFETY, FinishReason.PROHIBITED_CONTENT, FinishReason.BLOCKLIST, FinishReason.SPII];

/** The reason behind "fetch failed", such as ECONNRESET, is hidden one level deeper. */
function describe(error: unknown) {
  if (error instanceof ApiError) return `status ${error.status}`;
  const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error;
  const code = (cause as { code?: unknown } | undefined)?.code;
  return `no answer in time, ${typeof code === "string" ? code : cause instanceof Error ? cause.message.slice(0, 80) : "unknown"}`;
}

/** Asks Gemini for an answer in a fixed shape. A model that stays overloaded or is used up is replaced by the next one. */
export async function askGemini<T>(options: {
  apiKey: string;
  instructions: string;
  contents: Content[];
  schema: z.ZodType<T>;
  models?: string[];
  /** Tries for each model, and the longest wait for one try in milliseconds. */
  tries?: number;
  timeout?: number;
  /** Less thinking gives a faster answer. Without it, the model decides. */
  thinking?: ThinkingLevel;
  onBusy?: (model: string, reason: string, error?: unknown) => void;
}): Promise<Answer<T>> {
  const ai = new GoogleGenAI({ apiKey: options.apiKey });
  let last: unknown;
  for (const model of options.models ?? geminiModels) {
    for (let attempt = 0; attempt < (options.tries ?? 2); attempt++) {
      if (attempt > 0) await wait(5000 * attempt);
      const start = Date.now();
      let arrived = 0;
      try {
        // The answer comes in small pieces. A connection on which nothing arrives for 60 seconds gets cut,
        // and thinking about a whole storyboard can take longer than that. So the thoughts are sent along too, and then ignored.
        const pieces = await ai.models.generateContentStream({
          model,
          contents: options.contents,
          config: {
            systemInstruction: options.instructions,
            responseMimeType: "application/json",
            responseJsonSchema: z.toJSONSchema(options.schema),
            thinkingConfig: { includeThoughts: true, ...(options.thinking && { thinkingLevel: options.thinking }) },
            // The SDK's own hidden retries count against the small daily limit, so they are off.
            httpOptions: { timeout: options.timeout ?? 180_000, retryOptions: { attempts: 1 } },
          },
        });
        let text = "";
        let used: GenerateContentResponseUsageMetadata | undefined;
        for await (const piece of pieces) {
          arrived++;
          const blocked = piece.promptFeedback?.blockReason;
          const refusal = blocked ?? piece.candidates?.[0]?.finishReason;
          if (blocked || refusals.includes(refusal)) throw new RefusedError(`Google refused this (${refusal})`);
          for (const part of piece.candidates?.[0]?.content?.parts ?? []) if (!part.thought) text += part.text ?? "";
          used = piece.usageMetadata ?? used;
        }
        return {
          value: options.schema.parse(JSON.parse(text)),
          text,
          model,
          usage: { inputTokens: used?.promptTokenCount ?? 0, outputTokens: (used?.candidatesTokenCount ?? 0) + (used?.thoughtsTokenCount ?? 0) },
        };
      } catch (error) {
        if (!busy(error) && !usedUp(error)) throw error;
        last = error;
        options.onBusy?.(model, `${describe(error)}, ${arrived} pieces in ${Math.round((Date.now() - start) / 1000)} s`, error);
        if (usedUp(error)) break;
      }
    }
  }
  throw last;
}

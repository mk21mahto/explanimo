import { z } from "zod";

export function isTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const defaults = z.strictObject({
  voice: z.enum(["af_heart"]),
  targetSeconds: z.union([z.literal(30), z.literal(60), z.literal(90)]),
});
const pronunciation = z.strictObject({
  word: z.string().trim().min(1).max(100),
  say: z.string().trim().min(1).max(100),
});

export type Defaults = z.infer<typeof defaults>;
export type Pronunciation = z.infer<typeof pronunciation>;

/** What `PATCH /api/me` accepts. Unknown fields are refused. */
export const accountChange = z.strictObject({
  timeZone: z.string().max(100).refine(isTimeZone, "Unknown time zone").optional(),
  defaults: defaults.partial().optional(),
  pronunciations: z.array(pronunciation).max(200).optional(),
});
export type AccountChange = z.infer<typeof accountChange>;

/** The account as the browser sees it. Dates are text, and the Google id stays on the server. */
export type Account = {
  id: string;
  email: string;
  name: string;
  timeZone: string;
  defaults: Defaults;
  pronunciations: Pronunciation[];
  lastSignInAt: string;
};

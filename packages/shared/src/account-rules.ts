import { z } from "zod";

export function isTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** The choices for every video. An account keeps its own defaults. */
export const videoSettings = z.strictObject({
  voice: z.enum(["af_heart"]),
  targetSeconds: z.union([z.literal(30), z.literal(60), z.literal(90)]),
});
const pronunciation = z.strictObject({
  word: z.string().trim().min(1).max(100),
  say: z.string().trim().min(1).max(100),
});

export type Defaults = z.infer<typeof videoSettings>;
export type Pronunciation = z.infer<typeof pronunciation>;

export const passwordLength = { min: 12, max: 128 };

/** Spaces around it and capital letters make no difference. */
export const emailAddress = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const newPassword = z.string().min(passwordLength.min).max(passwordLength.max);

/** What `POST /api/auth/signup` accepts. */
export const signUpRequest = z.strictObject({
  name: z.string().trim().min(1).max(100),
  email: emailAddress,
  password: newPassword,
  timeZone: z.string().max(100).refine(isTimeZone, "Unknown time zone").optional(),
});
export type SignUpRequest = z.infer<typeof signUpRequest>;

/** What `POST /api/auth/login` accepts. A short password is simply wrong, so only the top length is checked. */
export const loginRequest = z.strictObject({ email: emailAddress, password: z.string().min(1).max(passwordLength.max) });

/** What `PATCH /api/me` accepts. Unknown fields are refused. */
export const accountChange = z.strictObject({
  timeZone: z.string().max(100).refine(isTimeZone, "Unknown time zone").optional(),
  defaults: videoSettings.partial().optional(),
  pronunciations: z.array(pronunciation).max(200).optional(),
});
export type AccountChange = z.infer<typeof accountChange>;

/** The account as the browser sees it. Dates are text, and the password hash stays on the server. */
export type Account = {
  id: string;
  email: string;
  name: string;
  timeZone: string;
  defaults: Defaults;
  pronunciations: Pronunciation[];
  lastSignInAt: string;
};

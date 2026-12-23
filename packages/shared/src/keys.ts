/** Every key the app needs, by build step. The names match .env.local.example. */
export const keys = [
  { name: "GEMINI_API_KEY", step: 1 },
  { name: "TRIGGER_SECRET_KEY", step: 1 },
  { name: "TRIGGER_PROJECT_REF", step: 1 },
  { name: "MONGODB_URI", step: 2 },
  { name: "GOOGLE_CLIENT_ID", step: 2 },
  { name: "GOOGLE_CLIENT_SECRET", step: 2 },
  { name: "ALLOWED_EMAILS", step: 2 },
  { name: "BLOB_READ_WRITE_TOKEN", step: 2 },
  { name: "META_APP_ID", step: 6 },
  { name: "META_APP_SECRET", step: 6 },
  { name: "TOKEN_ENCRYPTION_KEY", step: 6 },
] as const;

/** Says which keys are filled in. It never returns a value. */
export function keyStatus(env: Record<string, string | undefined>) {
  return keys.map(({ name, step }) => ({ name, step, filled: Boolean(env[name]?.trim()) }));
}

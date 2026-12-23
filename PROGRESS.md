# Explanimo progress

This is the one report for the whole project. It is updated at the end of every step.

**Last updated:** 23 December 2026
**Now:** the scaffold is finished. The next step waits for Micky's choice.

## Done

| What | Result |
| --- | --- |
| Product requirements | [Approved](https://claude.ai/artifact/EqesCjVDHJZyKRSi4jTpaa) |
| Two sample videos | Compound interest, and why the sky is blue. Made with a test pipeline, which is not in this folder yet |
| System design | [Approved](https://claude.ai/artifact/Rb8GHydFvjUmYgT2tEUe4a) |
| API and database design | [Written](https://claude.ai/artifact/D3GLL71jQJLkuNCXZmjVEX) |
| 20 screens in the Studio look | Approved by Micky. Not built yet |
| Scaffold | This folder: a Next.js app with one placeholder page, and the folders for the later parts |

## Next

The order below comes from the system design. It is a proposal until Micky confirms it. Each step will be split into smaller pieces.

| Step | What is built | Finished when | State |
| --- | --- | --- | --- |
| 0. Scaffold | App skeleton, key list, this report | It builds and its tests pass | Done |
| 1. Worker and drawing test | The sample pipeline on Trigger.dev, with Gemini planning the drawings | Three new topics look good, and the cost per video is known | Not started |
| 2. Foundation | Google sign-in, dashboard, saving | Work survives closing the browser | Not started |
| 3. Storyboard | Idea chat, storyboard, editing | An idea becomes an approved storyboard | Not started |
| 4. Video | The full video job, preview, download | A 90-second video is made without help | Not started |
| 5. Changes | Chat changes, versions, undo | One scene changes and the others stay the same | Not started |
| 6. Instagram | Connect, and post now | An approved video appears on Instagram once | Not started |
| 7. Final checks | Every test in the requirements | All tests pass | Not started |

## Waiting for Micky

- Create the GitHub repository now, or later?
- Is step 1 the right next step?

## Keys

Fill these in `.env.local`, never in chat. All of them are free for the planned use. Only the step being built needs its keys.

| Step | Name | What it is for | Where to get it |
| --- | --- | --- | --- |
| 1 | `GEMINI_API_KEY` | AI writing | [Google AI Studio](https://aistudio.google.com/apikey) |
| 1 | `TRIGGER_SECRET_KEY` | Runs the slow jobs | [Trigger.dev](https://cloud.trigger.dev), API keys page, Development. New keys expire after 90 days unless another date is chosen |
| 1 | `TRIGGER_PROJECT_REF` | Names the Trigger.dev project | Trigger.dev, project settings |
| 2 | `MONGODB_URI` | Database | [MongoDB Atlas](https://cloud.mongodb.com), free cluster, Connect |
| 2 | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Sign in with Google | [Google Cloud](https://console.cloud.google.com/apis/credentials), OAuth client |
| 2 | `ALLOWED_EMAILS` | Who may sign in. Not a key | Typed by Micky |
| 2 | `BLOB_READ_WRITE_TOKEN` | Stores videos and sound | [Vercel](https://vercel.com/dashboard/stores), Blob store |
| 6 | `META_APP_ID`, `META_APP_SECRET` | Posts to Instagram | [Meta for Developers](https://developers.facebook.com/apps) |
| 6 | `TOKEN_ENCRYPTION_KEY` | Protects the saved Instagram access | Made on the Mac with `openssl rand -base64 32` |

The voice (Kokoro) and the video maker (Remotion) need no key.

## Log

- **23 December 2026:** Scaffold created. TypeScript stays on version 6 for now, because Next.js's lint package does not support version 7 yet.

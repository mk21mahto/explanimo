# Explanimo progress

This is the one report for the whole project. It is updated at the end of every step.

**Last updated:** 25 December 2026
**Now:** every screen works on phones, tablets and computers. The next step needs three keys from Micky.

## Done

| What | Result |
| --- | --- |
| Product requirements | [Approved](docs/product-requirements.md) |
| Two sample videos | Compound interest, and why the sky is blue. Made with a test pipeline, which is not in this folder yet |
| System design | [Approved](docs/system-design.md) |
| API and database design | [Written](docs/api-and-database-design.md) |
| 20 screens in the Studio look | Approved by Micky |
| Scaffold | This folder: the app, the key list and the folders for the later parts |
| Full layout with sample data | All 8 screens and their 12 other versions. The list is at http://localhost:3000/screens |
| Phone and tablet layout | All 20 screens fit phones from 320 pixels wide, tablets and computers. Checked in Chrome, not yet on a real iPhone |
| GitHub repository | [mk21mahto/explanimo](https://github.com/mk21mahto/explanimo), public |
| Design documents in the repository | [Three documents with eight diagrams](docs/README.md) |
| Database access | The MongoDB login works from the Mac. The app itself does not use the database yet |
| Branch rule | Work goes to `dev`, then is merged into `main`. Written in [CLAUDE.md](CLAUDE.md) |

## Next

The order below comes from the system design. It is a proposal until Micky confirms it. Each step will be split into smaller pieces.

| Step | What is built | Finished when | State |
| --- | --- | --- | --- |
| 0. Scaffold and layout | App skeleton, key list, this report, every screen with sample data | Micky can click through the whole app | Built, waiting for Micky's look |
| 1. Worker and drawing test | The sample pipeline on Trigger.dev, with Gemini planning the drawings | Three new topics look good, and the cost per video is known | Not started |
| 2. Foundation | Google sign-in, dashboard, saving | Work survives closing the browser | Not started |
| 3. Storyboard | Idea chat, storyboard, editing | An idea becomes an approved storyboard | Not started |
| 4. Video | The full video job, preview, download | A 90-second video is made without help | Not started |
| 5. Changes | Chat changes, versions, undo | One scene changes and the others stay the same | Not started |
| 6. Instagram | Connect, and post now | An approved video appears on Instagram once | Not started |
| 7. Final checks | Every test in the requirements | All tests pass | Not started |

## What is still pretend

- Nothing is saved. Reloading the page brings the sample data back.
- Sign-in lets everyone through, and posting sends nothing to Instagram.
- AI answers, video progress and usage numbers are samples. There is no sound and no video file yet.
- The photos are cut out of the approved pictures, so they look a little soft. Sharper ones are needed before release.

## Waiting for Micky

- The three keys for step 1 in `.env.local`, listed below.
- Is step 1 the right next step?
- Do the screens look right on your own phone?

## Keys

Fill these in `.env.local`, never in chat. All of them are free for the planned use. Only the step being built needs its keys.

| Step | Name | What it is for | Where to get it |
| --- | --- | --- | --- |
| 1 | `GEMINI_API_KEY` | AI writing | [Google AI Studio](https://aistudio.google.com/apikey) |
| 1 | `TRIGGER_SECRET_KEY` | Runs the slow jobs | [Trigger.dev](https://cloud.trigger.dev), API keys page, Development. New keys expire after 90 days unless another date is chosen |
| 1 | `TRIGGER_PROJECT_REF` | Names the Trigger.dev project | Trigger.dev, project settings |
| 2 | `MONGODB_URI` | Database | [MongoDB Atlas](https://cloud.mongodb.com), free cluster, Connect. Filled in and tested |
| 2 | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Sign in with Google | [Google Cloud](https://console.cloud.google.com/apis/credentials), OAuth client |
| 2 | `ALLOWED_EMAILS` | Who may sign in. Not a key | Typed by Micky |
| 2 | `BLOB_READ_WRITE_TOKEN` | Stores videos and sound | [Vercel](https://vercel.com/dashboard/stores), Blob store |
| 6 | `META_APP_ID`, `META_APP_SECRET` | Posts to Instagram | [Meta for Developers](https://developers.facebook.com/apps) |
| 6 | `TOKEN_ENCRYPTION_KEY` | Protects the saved Instagram access | Made on the Mac with `openssl rand -base64 32` |

The voice (Kokoro) and the video maker (Remotion) need no key.

## Log

- **25 December 2026:** MongoDB connection tested. A small test record was saved, read back and removed.
- **24 December 2026:** Every screen now works on phones, because Micky asked for it. Before this, V1 was planned for computers only, so the design documents were updated too.
- **24 December 2026:** The three design documents and their diagrams were added to `docs`. This was the first work to go through the new `dev` branch.
- **24 December 2026:** Code pushed to [GitHub](https://github.com/mk21mahto/explanimo). Micky made the repository public, so nothing private may be committed.
- **23 December 2026:** Every screen built with sample data, because that is what Micky meant by scaffold.
- **23 December 2026:** Scaffold created. TypeScript stays on version 6 for now, because Next.js's lint package does not support version 7 yet.

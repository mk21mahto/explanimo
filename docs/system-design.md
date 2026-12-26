# Explanimo system design, V1

23 December 2026

Explanimo has a Next.js frontend, a Next.js backend API, a background worker on Trigger.dev, a MongoDB database and Vercel Blob file storage. The API answers quickly, and the worker does everything slow. This design follows the [approved requirements](product-requirements.md) and what the two sample videos taught us.

## Technology stack

The whole product is written in TypeScript, except the voice step, which is Python because Kokoro runs there.

| Layer | Technology | What it does | Why this one |
| --- | --- | --- | --- |
| **Frontend** | Next.js 16 with React 19 | All screens, for phones, tablets and computers | Frontend and API live in one project, and Vercel hosts it free |
| Frontend styling | Tailwind CSS 4, Lucide icons | The clean, minimal look | Free, and quick to keep consistent |
| Frontend data | TanStack Query | Loads data, shows progress, handles autosave | Retries and refreshes without custom code |
| Frontend preview | Remotion Player | Plays scenes in the browser before rendering | Uses the same scene code as the final video |
| **Backend API** | Next.js route handlers on Vercel | Login, saving, approvals, starting jobs | No separate server to run |
| Input checks | Zod | Checks every request and every AI answer | One definition shared by app and worker |
| **Backend worker** | Trigger.dev 4 | Runs long jobs, retries and regular upkeep | Keeps working when the browser is closed |
| Voice | Kokoro in Python, Heart voice | Narration and word timings | Free, with no account or key |
| Video | Remotion 4, headless Chrome, FFmpeg | Motion graphics, captions, MP4 file | Proven in both samples |
| **Database** | MongoDB Atlas (free cluster), official Node.js driver | All text, versions and job progress | Micky’s choice. A storyboard fits naturally in one document |
| **File storage** | Vercel Blob | Sound, videos, thumbnails and backups | Micky’s choice. 1 GB free, with no extra account. Cloudflare R2 can take over later |
| AI writing | Gemini 3.8 Flash and 3.5 Flash | Ideas, storyboards, chat edits, captions | Free tier, and it can answer in a fixed structure |
| Sign-in | Email and password, with scrypt from Node.js | Confirms who is signing in | Free, with no outside service to set up |
| Posting | Instagram API with Instagram Login | Publishes Reels | Meta’s official route |
| Code and tests | GitHub, Vitest, Playwright | Code storage, automatic tests | Free |

## How the parts connect

![The frontend talks to one backend, and the worker does the heavy work](diagrams/system-architecture.png)

*The frontend talks to one backend, and the worker does the heavy work (system architecture · the numbers match the table below)*

The picture was drawn before 25 December 2026, when Micky replaced Google sign-in with email and password. So the “Google sign-in” box no longer exists.

| No. | Connection | How | What travels |
| --- | --- | --- | --- |
| 1 | Browser to backend API | HTTPS with JSON, plus the session cookie | Edits, approvals, chat messages, progress checks |
| 2 | Backend API to worker | Trigger.dev SDK | Only the job number. The worker reads the rest from the database |
| 3 | Backend API to MongoDB | MongoDB driver, encrypted | Everything the screens show and save |
| 4 | Browser to Vercel Blob | HTTPS links that expire after 1 hour | Video, sound and thumbnails for playing and downloading |
| 5 | Backend API to Google | Google Gen AI SDK for Gemini | The idea chat, answered with three ideas at once |
| 6 | Worker to MongoDB and Vercel Blob | MongoDB driver, and the Vercel Blob SDK for files | Job progress, timings and finished files |
| 7 | Worker to outside services | HTTPS | Storyboard requests and posts |
| 8 | Instagram to Vercel Blob | An HTTPS link that lasts a few hours | Instagram downloads the video file by itself |

- **The app never waits for a video.** It saves the approved storyboard, starts a job and shows the progress the worker writes to the database.
- **The worker never trusts its memory.** It reads each job from the database and saves every finished step, so any step can be repeated safely.
- **The motion graphics code is shared.** The browser can preview a scene with the same Remotion code that the worker renders, before any render time is spent.
- **Every outside service sits behind one small file of code.** Any of them can be swapped without touching the rest.

All the code lives in one GitHub repository. The sample pipeline becomes the start of the worker and the motion graphics.

## How one video is made

![Every step of a video is saved before the next one starts](diagrams/one-video-flow.png)

*Every step of a video is saved before the next one starts (low-level flow of one video · read from the top down, each arrow is one call)*

During C, the browser asks the API for progress every 2 seconds and shows it scene by scene. During E, the saved post starts a worker run at once.

The storyboard is a structured file: for each scene it holds the narration, the visual, and cues tied to spoken phrases. This format worked in both samples, so the app keeps it.

1. **Write.** Gemini fills in the storyboard. The worker checks it before Micky sees it: every cue phrase must appear in the narration, and the length must fit. A failed check goes back to Gemini with the reason, up to 3 times.
2. **Approve.** Pressing “Create video” locks that version and starts one job. A second press finds the running job instead of starting another.
3. **Voice.** Kokoro (Heart) speaks each scene and reports when each word is heard. The sound and timings are saved per scene.
4. **Timing.** Word timings become start times for every movement and caption, with the 0.05-second correction found in the test.
5. **Render.** Remotion turns the plan into one 1080 × 1920 MP4.
6. **Verify.** The worker checks length, size, sound and that the picture is not blank. Only then does the video become “Ready”.

**Changing one scene.** Gemini returns only the edits for the scenes named in the request, and the app refuses edits to any other scene. Steps 3 and 4 run again for the changed scenes, then the whole video is rendered once.

**Posting.** The worker gives Instagram a temporary link to the file, waits until Instagram has processed it, publishes, and saves the post link.

### What a storyboard scene looks like

This is one scene as it is stored. Each movement names the spoken phrase that starts it, so the voice always leads the motion.

```json
{
  "id": "sunset",
  "visual": "drawing",
  "heading": "Why sunsets turn red",
  "narration": "At sunset, the light has to cross much more air.",
  "parts": [
    { "id": "sun", "type": "sun", "at": [9, 2] },
    { "id": "air", "type": "particles", "at": [6, 7] },
    { "id": "viewer", "type": "person", "at": [2, 12] }
  ],
  "moves": [
    { "part": "sun", "do": "move", "to": [10, 11], "when": "sunset" },
    { "part": "air", "do": "grow", "when": "much more air" }
  ]
}
```

## Frontend in detail

The frontend is one Next.js app. Pages load on the server, so the dashboard appears quickly, and the editing parts run in the browser.

Every screen works on phones, tablets and computers. Below a width of 1024 pixels, the side menu becomes a top bar and the columns stack. Finished and failed videos are shown only inside the app, as a mark on the video and at the top of the dashboard. There are no emails.

| Address | Screen | Main parts |
| --- | --- | --- |
| `/login` | Sign in | Email and password, and “Create an account” |
| `/` | Dashboard | “New video”. Once an idea was picked: video cards, search and status filter |
| `/videos/[id]/idea` | Idea | Left: “What should we make a video about?”, length, “Give me ideas”. Right: three ideas. A click on one starts the storyboard |
| `/videos/[id]/storyboard` | Storyboard | Scene cards with a live preview, claims list, chat |
| `/videos/[id]/creating` | Creating | Progress for each scene, cancel |
| `/videos/[id]/review` | Review | Video player, scene list, chat, earlier versions |
| `/videos/[id]/publish` | Publish | Caption, hashtags, cover, “Post now” |
| `/settings` | Settings | Instagram connection, defaults, usage, bin |

- **Where the state lives.** The server’s copy is the real one. TanStack Query keeps a local copy for the screens, and unsent edits also wait in the browser’s own storage.
- **Progress.** The Creating screen asks the API every 2 seconds. It stops asking when the job ends or the tab is hidden.
- **Preview.** Before the voice exists, a scene plays with estimated timings. Afterwards it plays with the real sound and timings.
- **Wrong step.** Opening a video always leads to the screen that matches its status.

## Backend API in detail

Every route except sign-in requires a valid session. Zod checks each request, and errors come back in one shape: a code, a plain message and whether a retry can help.

This is an overview. The [API and database design](api-and-database-design.md) holds the exact list and wins where the two differ.

| Method and address | What it does |
| --- | --- |
| `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout` | Creates an account, signs in, signs out |
| `GET /api/videos`, `POST /api/videos` | Lists videos, creates a new one |
| `GET /api/videos/[id]`, `DELETE /api/videos/[id]` | Opens a video, moves it to the bin |
| `POST /api/videos/[id]/restore`, `/duplicate` | Restores from the bin, copies as a new draft |
| `POST /api/videos/[id]/chat` | Idea chat. Gemini answers with three ideas |
| `POST /api/videos/[id]/storyboard` | Starts the job that writes the storyboard |
| `PATCH /api/versions/[id]` | Autosave. Refused if a newer save exists or the version is locked |
| `POST /api/versions/[id]/create-video` | Locks the version and starts the video job |
| `POST /api/versions/[id]/changes` | Starts a chat change, which makes a new version |
| `POST /api/versions/[id]/approve` | Approves the finished video |
| `POST /api/videos/[id]/undo` | Returns to an earlier version |
| `GET /api/jobs/[id]`, `POST /api/jobs/[id]/cancel`, `/retry` | Reads progress, cancels, continues from the failed step |
| `GET /api/files/[id]` | Gives a link to a private file that expires after 1 hour |
| `POST /api/posts`, `PATCH /api/posts/[id]`, `DELETE /api/posts/[id]` | Edits a post and posts it now. The exact addresses are in the API design |
| `GET /api/instagram/connect`, `GET /api/instagram/callback` | Opens Meta’s sign-in and saves the connection |
| `GET /api/usage` | Shows this month’s use of each service |

## Backend worker in detail

Each job below is one Trigger.dev task. The `make-video` task runs the others in order and waits for them, and waits longer than 5 seconds are not charged.

| Task | Started by | Machine | What it does |
| --- | --- | --- | --- |
| `write-storyboard` | API | Small 1x | Gemini writes, the worker checks, a draft is saved. Runs inside the app until the worker is built |
| `apply-change` | API | Small 1x | Turns a chat request into edits for the named scenes |
| `make-video` | API | Small 1x | Runs the steps below and records progress |
| `make-voice` | `make-video` | Medium 1x | Kokoro makes sound and word timings per scene |
| `render-video` | `make-video` | Medium 2x | Remotion makes the MP4 and thumbnail, then checks them |
| `publish-post` | API | Small 1x | Posts to Instagram exactly once |
| `check-stuck` | Every 30 minutes | Small 1x | Restarts stuck jobs and checks posts that stopped midway |
| `daily-upkeep` | Every day | Small 1x | Empties the bin, removes unused files, updates the usage totals |
| `weekly-upkeep` | Every week | Small 1x | Backs up the database and renews the Instagram key |

- **One video at a time.** Across all accounts, a lock in the database allows only one running `make-video`. Trigger.dev’s own limit is not enough, because a task that is waiting gives up its place.
- **Memory problems.** Voice and render restart on the next larger machine if they run out of memory. Trigger.dev [supports this directly](https://trigger.dev/docs/machines).
- **Python inside the worker.** The voice script and the Kokoro model are packed into the worker when it is deployed, so nothing is downloaded during a job.

**On this Mac first (26 December 2026).** Micky wants no costs and as little setup as possible, and Trigger.dev and Vercel Blob are not set up yet. So for now, the app starts `apps/worker/src/main.ts` as a separate program for each video, and files are kept in the folder `data`. One small file starts the worker (`apps/web/lib/worker.ts`) and one handles files (`packages/shared/src/files.ts`), so both can be replaced later. The worker keeps the Mac from falling asleep by itself, but the lid must stay open while a video is made. Sounds are saved as WAV instead of FLAC, because room is no problem there. On the Mac, a video takes about three times its own length to make.

## Visuals for any topic

**Decision: keep nine fixed templates and turn the tenth, “labelled diagram”, into a flexible drawing scene.** In that scene, AI arranges ready-made animated parts to fit the topic.

The second sample showed why. “Why is the sky blue?” needed five new scene types. One of them, key points, is among the ten planned templates. The other four were drawings about light and air that no fixed template would have covered.

| Option | Fits new topics | Reliability | Work to build |
| --- | --- | --- | --- |
| Ten fixed templates only | Weak. Science topics fall back to text and icons | High | Lowest |
| **Templates plus a drawing scene (chosen by Micky)** | Good for most topics | High, because every part is tested and AI only arranges them | Medium |
| AI writes new animation code for each video | Best in theory | Low. Code can break or look wrong, and it would run beside the app’s keys | Highest |

The drawing scene has three pieces:

- **A parts library.** 29 parts in the approved clean look, such as person, head, sun, jar, stairs, particles, arrow, icon and label. A drawing is a square of 12 by 12 units, and AI says where each part goes.
- **A short list of movements.** Appear, move, draw, grow, split, scatter, fill, empty, highlight and fade, each tied to a spoken phrase.
- **Automatic checks.** Parts must stay inside the safe area, labels must not overlap, and a scene holds at most 8 parts. The drawing must also fill enough of the square. Small mistakes, such as a covered label, are repaired without asking the AI again. A drawing that fails 3 times falls back to a fixed template.

This is untested, so it is the first thing to build. Gemini will write drawing scenes for three unrelated topics, and Micky judges them before the app is built around the idea. They will probably look simpler than the hand-made sky scenes. Drawings that work well are kept as examples for Gemini to follow.

## How data is saved

MongoDB holds text and state, and Vercel Blob holds files. The database is the single source of truth: if a file or a job disagrees with it, the database wins.

![Everything about a video hangs off one video record](diagrams/database-design.png)

*Everything about a video hangs off one video record (database design · 9 collections and their main fields)*

The picture was drawn before 25 December 2026, when Micky replaced Google sign-in with email and password. So `accounts` now has `passwordHash` in place of `googleId`, and `signInTries` was added.

| Collection | What it holds | Rule that matters |
| --- | --- | --- |
| accounts | Email, password hash, name, time zone, defaults | One per person. Nobody else can open it |
| sessions | Signed-in devices and their expiry | Deleting one signs that device out |
| signInTries | Recent tries for each email and address, as hashes | Stops password guessing. Deleted after 15 minutes |
| videos | Title, status, current version, dates | One status at a time, as in the requirements |
| versions | Storyboard, timings, checked claims, file names | Locked once approved. A change makes a new version |
| messages | Chat requests, answers and the version each one made | Kept with the video |
| jobs | Current step, finished steps, tries, errors | One active job per video |
| posts | Instagram caption, cover, result | One active post per version |
| connections | The account’s own Instagram, encrypted access key, expiry | The key is never sent to the browser |
| usage | Worker time, uploads and AI requests this month, for each account | All accounts together drive the 80% warning |

**Fast lookups.** Indexes cover the dashboard (`accountId` and `updatedAt`), versions (`videoId` and `number`), jobs (`state` and `lastProgressAt`) and posts (`state` and `updatedAt`). A unique index allows only one active job per video. Expired sessions are removed by the database itself.

Files in Vercel Blob follow one fixed layout:

```
videos/<videoId>/voice/<fingerprint>.flac
videos/<videoId>/versions/<number>/video.mp4
videos/<videoId>/versions/<number>/thumbnail.jpg
backups/<date>.gz
```

The fingerprint is made from the words and the voice. An unchanged scene therefore finds its existing file, and nothing is made again.

**Autosave.** Edits are kept in the browser at once and sent to the database within 2 seconds. Each save carries the number of the last save it knew about. If another tab saved in between, the older tab is asked to reload, and nothing is overwritten.

**Undo.** Going back points the video at an earlier version. Its files still exist, so nothing is made again while it is among the kept versions.

**Cleanup and backup.** A daily job empties the 30-day bin and removes old files that no saved version uses. A weekly job copies the database to Vercel Blob and keeps four copies.

### When file storage fills up

Vercel’s free plan never charges, but [passing a limit](https://vercel.com/docs/vercel-blob/usage-and-pricing) locks the files for 30 days. The app therefore stops itself before that happens.

- **Room.** 1 GB holds roughly 100 finished videos, at up to 9 MB of video and 1.5 MB of sound each. Several kept versions of one video each count.
- **Warning at 80%.** Settings shows which old versions can be removed.
- **Stop at 95%.** New videos wait until space is freed. Finished videos can still be watched, downloaded and posted.
- **Other limits.** 2,000 uploads and 10 GB of downloads a month. A video needs about 5 to 15 uploads, so storage normally fills first. New videos and downloads also pause at 95% of these limits.

**Moving to Cloudflare R2 later.** All file access goes through one small file of code with three actions: save, make a link, delete. Each saved file name also records which store holds it. New files can then go to R2 while old ones keep working, and a small job can move the old ones over.

## How failures are handled

Every step can run twice without harm, because it first looks for its own saved result. That makes a retry the answer to most failures.

| What goes wrong | What the system does | What Micky sees |
| --- | --- | --- |
| A service is slow or down | Tries up to 3 times with longer waits, then stops at that step | Which service failed, and a retry button |
| A daily or monthly limit is reached | Stops without wasting tries | Which limit it was, and when it resets |
| A key is wrong or expired | Stops at once | Which key to replace |
| Voice or render runs out of memory | Runs that step again on a larger machine | A slower video |
| Gemini returns a broken storyboard | Sends the error back and asks again, up to 3 times | Nothing, unless all tries fail |
| The worker dies midway | A check every 30 minutes finds jobs with no progress for 10 minutes and restarts them from the last finished step | Progress continues |
| The finished file is silent, blank or the wrong length | Renders once more, then stops | “Needs attention” with the reason |
| The browser closes or goes offline | The job carries on. Unsent edits wait in the browser | The same step on return |

Trigger.dev’s free plan keeps logs for only 1 day, so errors are also saved in the job record.

### Posting exactly once

Posting is the one step that cannot simply be repeated, so it has its own rules.

1. The worker claims the post in the database. Only one run can succeed, so two runs can never post the same video.
2. It saves Instagram’s upload number before it publishes.
3. If the answer to “publish” is lost, it asks Instagram for the status of that upload. It tries again only if Instagram says the upload was not published.
4. If Instagram gives no clear answer, the video is marked “Needs attention” and is not posted again.

### Posting starts only with “Post now”

Micky decided to leave scheduled posts out of V1. The 30-minute check still finds any post that stopped midway and asks Instagram whether it went out. Scheduling can be added later on top of the same posting steps.

## Login and security

**One account belongs to one person.** Nobody else can open that account or its dashboard, and there is no sharing between accounts.

- **Everything is private.** Every request is checked against the account that is signed in. Someone else’s video, file or post answers “not found”.
- **Own Instagram.** Each account connects its own Instagram and can post only there.
- **Who can sign up.** Anyone who can open the app can create an account, and each account sees only its own work. Micky keeps the app private. If it ever goes online, sign-up needs a limit first, because strangers could use up the shared free limits.
- **Switching an account off.** A disabled account is signed out everywhere and cannot sign in until it is enabled.
- **No monthly limits.** Accounts have no video limit. Only the free plans’ own limits apply, and all accounts share those.

The technical protections are:

- **Passwords.** Only a scrambled version (a scrypt hash) is saved, never the password itself. A password has at least 12 characters.
- **Wrong guesses.** After 5 wrong tries for one email from one address, sign-in waits up to 15 minutes. There are also wider limits for each address and each email.
- **Forgotten password.** There is no email service, so the password is reset with a command on the computer that holds the project. This signs the account out everywhere.
- **Emails are not checked.** The app cannot tell whether an email belongs to the person who signs up. That is fine while the app is private.
- **Session.** Signing in sets a cookie that page scripts cannot read. It lasts 30 days, and the database holds only a hash of it.
- **Requests from other sites.** The API refuses any change that does not come from the app’s own address.
- **Files.** The file store is private. Files open only through links that expire.
- **Instagram key.** It is encrypted before it is saved, with a secret that is not in the database.
- **Text from outside.** Pasted notes are sent to Gemini as source text, and Gemini can only return a storyboard. It cannot run code or start posts.
- **Database access.** Vercel and Trigger.dev do not have fixed addresses on free plans, so the database accepts any address. It relies on a long random password and encrypted connections.

Keys are entered in each service’s settings page, never in code or chat.

| Key | Web app (Vercel) | Worker (Trigger.dev) |
| --- | --- | --- |
| MongoDB connection | Yes | Yes |
| File store access (Vercel Blob) | Built in | Yes |
| Gemini | Yes | Yes |
| Trigger.dev | Yes | Not needed |
| Meta app ID and secret | Yes | No |
| Encryption secret for the Instagram key | Yes | Yes |

## Code layout, testing and release

```
explanimo/
  apps/
    web/            Next.js: screens and API routes
    worker/         Trigger.dev tasks
      python/       Kokoro voice script
  packages/
    motion/         Remotion scenes, parts library, captions
    shared/         Zod definitions, database and file access
    services/       One file each for Gemini and Instagram
  tests/            Full-flow browser tests
```

| Test | Tool | What it proves |
| --- | --- | --- |
| Rules | Vitest | Cue times, length limits, claim-once posting, edit limits per scene |
| Private accounts | Vitest | One account can never open another account’s videos, files or posts |
| Every scene type | Remotion still images | Text fits, and nothing leaves the safe area |
| Voice sync | The checker from the pipeline test | Each movement starts within 0.2 seconds of its word |
| Full flow | Playwright with stand-in services | Idea to finished post, including closing the browser midway |

Pushing code to GitHub runs the tests. If they pass, Vercel releases the app, and GitHub releases the worker to Trigger.dev. A separate test database keeps experiments away from real videos.

Errors are saved with the video, step and time, and never contain keys. The Settings screen shows this month’s usage and warns at 80% of a limit.

## Does it fit the free plans?

**Trigger.dev’s free $5 a month should cover roughly 70 to 220 one-minute videos, by our estimate.** The higher number assumes its machines are as fast as our test machine. The lower one assumes they are three times slower. Each change to a finished video uses one more render.

We measured the 57-second sky sample on 23 December 2026 with limited processors, to match the machine sizes Trigger.dev offers.

| Step | Measured | Memory | Planned machine | Cost at that speed |
| --- | --- | --- | --- | --- |
| Voice, 1 processor | 18 seconds | 0.8 GB | Medium 1x (1 processor, 2 GB) | $0.002 |
| Render, 2 processors | About 115 seconds, projected from a third of the video | 1.7 GB | Medium 2x (2 processors, 4 GB) | $0.020 |
| Render, 4 processors | 71 seconds | 2.7 GB | Large 1x, only as a fallback | $0.024 |

This has not run on Trigger.dev itself. Its machines may be slower, and the 325 MB voice model must be packed into the worker. Both are checked in the first build step.

| Service | Free limit | What Explanimo needs |
| --- | --- | --- |
| [Trigger.dev](https://trigger.dev/pricing) | $5 of use a month, no card. Work stops when it runs out | About $0.02 to $0.06 a video, plus under $0.20 a month for the 30-minute check |
| [Gemini](https://ai.google.dev/pricing) | Free on Flash models. Daily limits show only in the account | A few requests per video |
| [Vercel Blob](https://vercel.com/docs/vercel-blob/usage-and-pricing) | 1 GB, 2,000 uploads and 10 GB of downloads a month | The samples are 4 to 9 MB each, plus 1.5 MB of sound when stored as FLAC |
| [MongoDB Atlas](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) | 0.5 GB. Pauses after 30 days without use | Well under 1 MB of text per video. The regular checks keep it awake |
| [Vercel](https://vercel.com/docs/plans/hobby) | Personal use, requests of up to 5 minutes | The app only. No video work runs here |

## Build order and accounts

Each account is created only when its step begins.

| Step | What is built | Accounts needed | Finished when |
| --- | --- | --- | --- |
| 1. Worker and drawing scene | The sample pipeline running on Trigger.dev, with Gemini writing the storyboards | GitHub, Trigger.dev, Google AI Studio | Three new topics look good, and the cost per video is measured |
| 2. Foundation | Email and password sign-in, private accounts, dashboard, saving, autosave | Vercel, MongoDB | Work survives closing the browser |
| 3. Storyboard | Idea chat, storyboard, editing, flagged claims | None | An idea becomes an approved storyboard |
| 4. Video | The full job, preview, download | None | A 90-second video is made without help |
| 5. Changes | Chat changes, versions, undo | None | One scene changes and the others stay the same |
| 6. Instagram | A test post first, then connect and post now | Meta developer, a new Instagram business account | An approved video appears on Instagram exactly once |
| 7. Final checks | Every test in the requirements | None | All tests pass |

## What differs from the requirements

Micky decided these points on 23 December 2026, after the requirements were approved.

- **Accounts.** One private account per person, with email and password. Micky chose this on 25 December 2026 in place of Google sign-in, because it needs no outside setup. Only Micky’s account is active for now.
- **Pictures.** V1 uses drawings and icons only, like the two samples. There are no AI-made images, so no Cloudflare account is needed. The “illustration with text” template becomes “icon with text”.
- **Visuals.** The “labelled diagram” template becomes the flexible drawing scene, tested on three new topics first.
- **Posting.** V1 has “Post now” only. Scheduled posts come later.
- **File storage.** Vercel Blob replaces Cloudflare R2 for now.
- **Screens.** V1 works on phones too. It was limited to computers at first, and Micky added phones on 24 December 2026.
- **Alerts.** They appear only inside the app.
- **AI model.** Google has [replaced Gemini 3.5 Flash](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash), so storyboards ask 3.8 Flash first and 3.5 Flash if that fails. Ideas ask 3.5 Flash first, because 3.8 Flash was often slow or silent in December 2026.

The Instagram test post also moves from the first stage to the start of step 6, so the Meta account can wait. Until then, there is a small risk that posting needs more setup than expected.

## Open points

- **Before friends join: Gemini.** Google’s [terms](https://ai.google.dev/gemini-api/terms) allow only its paid service when an app is offered to people in the EU, Switzerland or the UK. Micky decides about that before adding a friend there.
- **Before friends join: Instagram.** Without a review, Meta’s access covers [only a business we own or manage](https://developers.facebook.com/documentation/instagram-platform/app-review). Friends can probably connect their own Instagram only after Meta reviews the app. They can still create and download videos.
- **Two checks on Vercel Blob.** Skipping through a video in the player is tested in step 2. Instagram fetching a file through an expiring link is tested in step 6.

Other pages used: [Trigger.dev limits](https://trigger.dev/docs/limits), [Trigger.dev runs](https://trigger.dev/docs/runs) and [Instagram publishing](https://developers.facebook.com/docs/instagram-platform/content-publishing/).

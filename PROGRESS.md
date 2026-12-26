# Explanimo progress

This is the one report for the whole project. It is updated at the end of every step.

**Last updated:** 26 December 2026
**Now:** an approved storyboard becomes a finished video with voice and captions. Micky made the first one, about Barcelona, likes it and downloaded it. A finished video can now be changed by chat. Next comes the Instagram option.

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
| Database access | The MongoDB login works from the Mac, and the app saves accounts and sessions there |
| Sign-in backend | Sign-up, login, 30-day sessions, sign-out, a limit on wrong passwords, password reset by command, and blocking of disabled accounts. Tested on the real database, and by hand in the browser. Not tested on a real phone |
| Drawings planned by AI | Gemini places ready-made animated parts, and the app checks every plan and sends mistakes back. Micky is happy with how the test drawings look |
| New video screen | The topic is on the left and three ideas are on the right. A click on an idea starts the storyboard. Gemini 3.5 Flash is asked first, because it usually answers faster |
| Storyboard | Written by Gemini and saved in the database, with moving previews without sound. It can be edited, saves by itself, and is locked when approved |
| Finished video | Made on this Mac from an approved storyboard, with the Heart voice, drawings that follow the spoken words, and captions. The app shows the progress and plays the result. It can be cancelled and tried again |
| Download | A button under the finished video saves it as an MP4 file, named after the title and the day it was made. Only the owner can download it. Micky tried it |
| Changes by chat | On a finished video, a person writes what to change. The app shows which scenes would change and the new length, and only a yes makes a new version. Scenes that are not named stay the same. Earlier versions can be restored, and the storyboard has a way back to the finished video. One change usually uses 1 Gemini request and never more than 3. Not yet tested with a real Gemini answer |
| Dashboard | Starts empty, and shows a video once an idea was picked for it |
| Working order | Every change gets a code review and a manual test before it is committed. Written in [CLAUDE.md](CLAUDE.md) |
| Branch rule | Work goes to `dev`, then is merged into `main`. Written in [CLAUDE.md](CLAUDE.md) |

## Next

The order below comes from the system design. Micky moved sign-in ahead of step 1 on 25 December 2026. Each step will be split into smaller pieces.

| Step | What is built | Finished when | State |
| --- | --- | --- | --- |
| 0. Scaffold and layout | App skeleton, key list, this report, every screen with sample data | Micky can click through the whole app | Built, waiting for Micky's look |
| 1. Worker and drawing test | The sample pipeline on Trigger.dev, with Gemini planning the drawings | Three new topics look good, and the cost per video is known | Drawings approved. The worker runs on this Mac instead, which costs nothing. Trigger.dev is only needed if the app goes online |
| 2. Foundation | Email and password sign-in, dashboard, saving | Work survives closing the browser | Built. Videos and storyboards are saved. Settings are not saved yet |
| 3. Storyboard | Idea chat, storyboard, editing | An idea becomes an approved storyboard | Built. The storyboard itself cannot be changed by chat yet, only the finished video |
| 4. Video | The full video job, preview, download | A 90-second video is made without help | Built. Micky made a video from a storyboard of about 60 seconds and downloaded it. 90 seconds are not tested yet |
| 5. Changes | Chat changes, versions, undo | One scene changes and the others stay the same | Built for finished videos. A first change with a real Gemini answer is still to come |
| 6. Instagram | Connect, and post now | An approved video appears on Instagram once | Not started |
| 7. Final checks | Every test in the requirements | All tests pass | Not started |

## What is still pretend

- Settings are not saved. The API can save them, but the Settings screen does not use it yet.
- The Post screen still shows sample data.
- Posting sends nothing to Instagram.
- Usage numbers are samples.
- The photos are cut out of the approved pictures, so they look a little soft. Sharper ones are needed before release.

## Known points

Found in the code reviews and tests of 26 December 2026. None of them is urgent.

- An idea can still be changed while its storyboard is being written. If an answer gets lost, two ideas can get mixed.
- If the answer with the first ideas gets lost and the topic is then changed, the old topic can get mixed with the new idea.
- Topics without a chosen idea count among the 30 newest videos that Gemini is told about (`chat/route.ts` calls `listVideos` without `chosen: true`).
- If both Gemini models stay silent for 30 seconds, the person still gets an error instead of ideas. The second round only helps when Gemini says it is overloaded (503). The log shows how many pieces had arrived. If failed tries show several pieces, a longer limit is the fix.
- If both models are already left out because of an earlier click, the second round for ideas can also ask the one that was just silent. That can waste one request.
- The dashboard shows only the newest 30 videos and does not say so.
- Gemini 3.8 Flash often stays silent for a minute. The app then asks 3.5 Flash, so a storyboard can take a few minutes.
- The dashboard does not look for jobs that died. Such a video says "Creating" there until it is opened, or until another video is made.
- If the Mac really sleeps while a video is made, the person only reads "Something went wrong on our side". A clearer message would help.
- If the real voice is longer than 99 seconds although the estimate fitted, the page still offers "Try again", but only "Edit the storyboard" helps.
- If starting the video fails after the storyboard was locked, the storyboard still looks editable until the page is loaded again.
- If a finished video was edited several times and an earlier version was then restored, "Edit the storyboard" can bring back a storyboard that was already replaced (`leftStoryboard` in `storyboards.ts`).
- Once a storyboard was edited and left, "Edit the storyboard" always opens that edit. There is no fresh start from the finished video.
- Edits left in the storyboard of version 1 are not in a version 2 that was made by chat, and the screen does not say so.
- Opening the storyboard while a change by chat is being worked out cancels the change, and its text does not come back.
- A video that failed after its storyboard was edited has no direct way back to the finished one. "Edit the storyboard" leads there.
- Old videos and voices in `data/files` are never deleted.
- If the worker is killed in the middle of a video, its hidden Chrome and its temporary folder stay behind.

## Waiting for Micky

- Do the screens look right on your own phone?

## Creating your account

1. Start `npm run dev` and open http://localhost:3000. A phone on the same Wi-Fi works too.
2. Press "Create an account". Any email works, and the password needs at least 12 characters.

The app is meant to stay private. If it ever goes online, sign-up needs a limit first.

`ALLOWED_EMAILS` and the two `GOOGLE_` lines in `.env.local` are no longer used and can be deleted.

If you forget the password, run `npm run account -- reset-password <email>` in the project folder.

## Keys

Fill these in `.env.local`, never in chat. All of them are free for the planned use. Only the step being built needs its keys.

| Step | Name | What it is for | Where to get it |
| --- | --- | --- | --- |
| 1 | `GEMINI_API_KEY` | AI writing | [Google AI Studio](https://aistudio.google.com/apikey). Filled in and accepted |
| 1 | `TRIGGER_SECRET_KEY` | Not used for now. Would run the slow jobs online | [Trigger.dev](https://cloud.trigger.dev), API keys page, Development. New keys expire after 90 days unless another date is chosen. Filled in and tested |
| 1 | `TRIGGER_PROJECT_REF` | Not used for now. Names the Trigger.dev project | Trigger.dev, project settings. Filled in and the format is right. Fully tested when the first task runs |
| 2 | `MONGODB_URI` | Database | [MongoDB Atlas](https://cloud.mongodb.com), free cluster, Connect. Filled in and tested |
| 2 | `BLOB_READ_WRITE_TOKEN` | Not used for now. Would store videos and sound online | [Vercel](https://vercel.com/dashboard/stores), Blob store |
| 6 | `META_APP_ID`, `META_APP_SECRET` | Posts to Instagram | [Meta for Developers](https://developers.facebook.com/apps) |
| 6 | `TOKEN_ENCRYPTION_KEY` | Protects the saved Instagram access | Made on the Mac with `openssl rand -base64 32` |

The voice (Kokoro) and the video maker (Remotion) need no key. The voice is installed once with `npm run voice:setup`.

## Log

- **26 December 2026:** Changes by chat passed the tests, the code review, and a check by hand at computer and phone size with made-up answers. Micky could not find the chat after pressing "Edit the storyboard", so the chat box got a frame and a clearer name, and the storyboard got a way back to the video. The review found that the chat could keep waiting forever when a suggestion was dismissed in another tab. That is fixed and was checked by hand. No Gemini requests were used, and it was not tested on a real phone.
- **26 December 2026:** Getting ideas failed twice for Micky. Ideas now ask Gemini 3.5 Flash first, then 3.8 Flash. If one of them is overloaded, there is a second round after 5 seconds, with at most 4 requests for one click. It passed the tests and the code review, and Micky then got ideas in the app.
- **26 December 2026:** The download button passed the tests, the code review, and a check by hand at computer and phone size. The saved file was the same as the original, and another account could not get it. Micky downloaded the Barcelona video. It was not tested on a real phone.
- **26 December 2026:** The video step passed the code review, the tests, and a check by hand of making, cancelling, failing, trying again and editing. In a 35-second sample, the captions were within 0.04 seconds of the voice at the 13 places that could be measured. Making it took under 2 minutes. No Gemini requests were used.
- **26 December 2026:** Micky chose to keep the voice and the videos on this Mac instead of in the cloud.
- **26 December 2026:** The first real storyboard failed, because Gemini did not answer within 60 seconds and the connection was cut. Answers are now read piece by piece, and a silent model is skipped. Micky's next try in the app worked.
- **26 December 2026:** Ideas, storyboards and drawings passed the code review and all tests. The storyboard was clicked through on 25 December at computer and phone size with saved answers. Changes to `gemini.ts` since then were checked by tests, and by Micky's own storyboard except for one small last fix.
- **25 December 2026:** Micky asked for a simpler start: an empty dashboard, and a New video screen with the topic on the left and three ideas on the right. The database was emptied.
- **25 December 2026:** Gemini and Trigger.dev keys tested. Gemini 3.5 Flash answered. Gemini 3.8 Flash, the planned model, was overloaded or did not answer, so it must be tried again before step 1 depends on it.
- **25 December 2026:** Two small sign-in problems from the first manual test fixed: a clearer message for a wrong email, and sign-ups no longer use up password tries. Both fixes passed code review and a second manual test. The limit of 30 sign-ups in 15 minutes was checked only by an automatic test.
- **25 December 2026:** Micky set the working order: code review, manual test, progress report, then push.
- **25 December 2026:** The list of allowed emails was removed, so any email can create an account. Micky keeps the app private.
- **25 December 2026:** The list of allowed emails moved from `.env.local` into the database, because Micky chose that. One command adds a person, without a restart.
- **25 December 2026:** Google sign-in replaced with email and password, because Micky prefers it. The design documents were updated, but two of their pictures still show Google.
- **25 December 2026:** Sign-in backend built, before the drawing test, because Micky asked for it. The database design gained a mark for disabled accounts.
- **25 December 2026:** MongoDB connection tested. A small test record was saved, read back and removed.
- **24 December 2026:** Every screen now works on phones, because Micky asked for it. Before this, V1 was planned for computers only, so the design documents were updated too.
- **24 December 2026:** The three design documents and their diagrams were added to `docs`. This was the first work to go through the new `dev` branch.
- **24 December 2026:** Code pushed to [GitHub](https://github.com/mk21mahto/explanimo). Micky made the repository public, so nothing private may be committed.
- **23 December 2026:** Every screen built with sample data, because that is what Micky meant by scaffold.
- **23 December 2026:** Scaffold created. TypeScript stays on version 6 for now, because Next.js's lint package does not support version 7 yet.

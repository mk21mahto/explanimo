# Explanimo product requirements, V1

23 December 2026

Explanimo V1 is a personal tool that turns an idea into a narrated, motion-animated explainer video and posts it to Instagram. Micky approves the storyboard and the finished video, and AI does everything in between.

## Core features

1. **Account and dashboard.** Each person has their own private account, with one dashboard for all their videos.
2. **AI idea planning.** Chat with AI to find or sharpen a topic.
3. **Combined script and storyboard.** One click produces every scene with its narration.
4. **Motion graphic generation.** AI arranges animated parts into drawings that fit the topic, next to ready-made scenes for text and charts, all in a clean, minimal style.
5. **AI voiceover and synchronization.** An English voice narrates, and each animation plays when its words are spoken.
6. **Automated captions.** Captions appear on the video, and AI writes the Instagram post caption.
7. **Conversational revision.** Tell AI what to change in plain words, and it changes only that.
8. **Video preview and export.** Watch the video in the app and download it.
9. **Instagram connection and publishing.** Connect once, then post with one press.
10. **Reliable generation and autosave.** Failed steps retry, and no work is lost.

Videos are educational, vertical (9:16) and 30, 60 or 90 seconds long. The app has no credits or usage limits, although the AI services it uses still have their own limits and charges.

Micky approved these features and the tools below on 23 December 2026. “Account” means one account for one person, and only Micky’s is active in V1. Later that day Micky moved scheduled posts out of V1, chose Google sign-in, flexible drawings without AI-generated pictures, and Vercel storage, and limited V1 to computer screens. On 24 December 2026 Micky added phone screens to V1. On 25 December 2026 Micky replaced Google sign-in with email and password.

**Audience:** the first users are creators and educators who post educational content on Instagram. V1 is tested by Micky alone, before it is opened to others.

## Tools

V1 starts on free plans. A paid plan is only needed when a limit below gets in the way.

| Job | Tool | Free limit that matters |
| --- | --- | --- |
| Ideas, storyboard and chat changes | [Gemini 3.8 Flash and 3.5 Flash](https://ai.google.dev/gemini-api/docs/pricing). Ideas ask 3.5 Flash first, storyboards 3.8 Flash | Request limits per minute and per day, shown in Google AI Studio |
| Voiceover | [Kokoro](https://github.com/remsky/Kokoro-FastAPI) | No account, key or voice limit. It runs inside the background work, so it uses some Trigger.dev time |
| Motion graphics and final video | [Remotion](https://www.remotion.dev/docs/license/pricing) | Free for up to 3 people |
| Saved work | [MongoDB Atlas](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations.md) | 0.5 GB. Pauses after 30 days without use |
| Video, audio and cover files | [Vercel Blob](https://vercel.com/docs/vercel-blob/usage-and-pricing) | 1 GB stored and 10 GB transferred a month. Going over a limit blocks access to the files for 30 days |
| Background work | [Trigger.dev](https://trigger.dev/pricing) | $5 of usage a month. Work stops when it runs out |
| Posting | [Meta’s Instagram API](https://developers.facebook.com/docs/instagram-platform/content-publishing/) | 100 posts in 24 hours |

The web app is a TypeScript app hosted on [Vercel’s free plan](https://vercel.com/docs/plans/hobby). Files start on Vercel too, and can move to Cloudflare R2 later when Vercel’s free storage is full.

## User flow

There are three steps: give an idea, approve the storyboard and approve the video. At either approval, changes are requested by chatting with AI.

![Three steps for you, AI does the rest](diagrams/user-flow.png)

*Three steps for you, AI does the rest (user flow · 3 user steps, 3 AI steps)*

### Main flow, step by step

1. The user signs in and presses “New video”.
2. The app asks what the video should be about. The user types a question, a topic, a rough idea or notes, then presses “Give me ideas”.
3. AI suggests three ideas based on that text. The user can choose the length, and either picks an idea or asks for others.
4. A click on an idea starts the storyboard, which AI writes. The user reads it, changes it by chat or by typing, and checks any flagged claims.
5. The user presses “Create video”. This approves the storyboard and locks that version.
6. The video is created in the background, and progress is shown scene by scene.
7. The user watches the video and asks for changes if needed. Only the affected parts are rebuilt.
8. The user presses “Approve”, then checks the Instagram caption and cover.
9. The user presses “Post now” or downloads the file.
10. The dashboard shows the post as published, with a link to it.

### Other flows

- **First-time setup:** sign in, check that each service is connected, then connect Instagram. Videos can be made before Instagram is connected.
- **Return to unfinished work:** opening a video from the dashboard returns to the exact step where it was left.
- **Edit after approval:** any change removes the approval. The video must be approved again before it can be posted.
- **Reuse:** a video can be duplicated as a new draft. The original stays as it is.
- **Delete:** deleting asks for confirmation and moves the video to a bin for 30 days. It does not remove a post from Instagram.
- **Reconnect Instagram:** when the connection expires, approved videos are kept and can be posted after the user reconnects.

### Video statuses

Each video has one status at a time. A retry continues from the step that failed.

![A video waits for approval twice before it can be posted](diagrams/video-statuses.png)

*A video waits for approval twice before it can be posted (video statuses · 7 statuses)*

## Screens

| Screen | What it shows | Main action |
| --- | --- | --- |
| Sign in | Email and password, and a form for a new account | Log in |
| Dashboard | All videos with thumbnail, title, length, status and last change. Search and status filter | New video |
| Idea | Topic and length on the left, three ideas on the right | Click an idea |
| Storyboard | Scene cards, total length, flagged claims and a chat box | Create video |
| Creating | Progress for each scene. The page can be closed | None. Cancel is available |
| Review | Video player, scene list, chat box and earlier versions | Approve |
| Publish | Preview, caption, hashtags, cover and the Instagram account | Post now |
| Settings | Instagram connection, default voice and length, usage of each service, bin | Connect Instagram |

Every screen also needs a loading state, an empty state and an error state. Every screen works on phones, tablets and computers. Micky will make the screens in Google Stitch.

## Requirements and edge cases by feature

Numbers such as scene counts, waiting times and retry counts are proposed starting values. They will be tuned on the first sample videos.

### 1. Account and dashboard

**What it does**

- The user signs in with an email and a password. Any email can create an account.
- After 5 wrong passwords, sign-in waits up to 15 minutes.
- One account belongs to one person. Nobody else can open that account, its dashboard, its videos or its Instagram connection.
- The app supports separate accounts from the start, but only Micky’s is active in V1. Friends can be added later, each with their own account and dashboard. The sign-up page takes any email, because Micky keeps the app private.
- Accounts have no monthly limit.
- Every page and file except the sign-in page requires sign-in.
- A session lasts 30 days on a trusted device. Signing out ends it at once.
- The dashboard lists videos with the most recently changed first.
- Videos that need attention appear at the top with a short reason. All alerts appear inside the app only.

**Edge cases**

| Situation | What happens |
| --- | --- |
| Someone signs in to an account that is switched off | The app says that the account is switched off, and nothing else is shown |
| Wrong email or password | The app says that one of them is not right, without saying which. The user can try again |
| Forgotten password | It is reset with a command on the computer that holds the project, because V1 sends no emails |
| Session ends while editing | Work is already saved. After sign-in, the user returns to the same page |
| No videos yet | The dashboard shows a short welcome and the “New video” button |
| Same video open in two tabs or devices | The older tab is told that a newer version exists and must reload before editing |
| Video deleted by mistake | It can be restored from the bin for 30 days |

**Done when** Micky can sign in, start a video and reopen any earlier one at the right step.

### 2. AI idea planning

**What it does**

- Asks what the video should be about, and starts from a question, a topic, a rough idea or pasted notes of up to 10,000 characters.
- “Give me ideas” suggests three ideas (angles) based on that text. Each has a title, a one-line hook, the main point and a suitable length.
- Asks at most one question at a time, and only when the topic is unclear.
- Remembers past video topics so that it does not suggest the same idea again.
- Uses the notes as the main source when notes are given.

**Edge cases**

| Situation | What happens |
| --- | --- |
| Empty or one-word topic | AI suggests specific angles for that word. An empty box cannot be sent |
| Topic too broad for 90 seconds | AI suggests narrower parts, each of which could be a video |
| Notes too long | The user is told the limit and can shorten them. Nothing is cut silently |
| Notes contain instructions aimed at AI | They are treated as source text, not as commands |
| Topic is not in English | AI understands it but writes the video in English and says so |
| Topic is not educational | AI offers an educational angle on it |
| Topic depends on recent events | AI warns that its knowledge may be out of date and asks for a source or notes |
| Medical, legal or financial topic | Claims are flagged for checking, and general wording is preferred to personal advice |
| AI service declines the topic | The user sees that the service declined it and can rephrase |

**Done when** a rough topic becomes a clear idea with one text and one click.

### 3. Combined script and storyboard

**What it does**

- One button writes the whole storyboard: hook, explanation, example and short closing line.
- Each scene card shows its narration, on-screen text, visual, what moves and when, and estimated length.
- Narration can be typed over directly. Scenes can be reordered, added, duplicated or deleted.
- On-screen text is short, with at most about 12 words at a time.
- Uncertain facts, numbers and quotes are flagged. The user marks each as checked, edits it or removes it.
- “Create video” approves narration and scenes together.

| Chosen length | Scenes | Narration |
| --- | --- | --- |
| 30 seconds | 3 to 5 | About 70 to 80 words |
| 60 seconds | 6 to 9 | About 140 to 155 words |
| 90 seconds | 9 to 12 | About 210 to 230 words |

**Edge cases**

| Situation | What happens |
| --- | --- |
| Storyboard is more than 10% too long or short | The user sees the difference and can fix it or continue. AI does not try again by itself, to save free requests |
| Edits push the video over 99 seconds | “Create video” is disabled until it is shortened. AI offers to shorten it |
| Flagged claims are still unchecked | A reminder lists them. The user can go back or continue knowingly |
| Scene with no narration | It is allowed for up to 3 seconds. Otherwise the user is asked to add words or remove it |
| All scenes deleted | The storyboard can be undone or written again |
| On-screen text does not fit | It is shortened or split across two moments. It is never shrunk below the readable size |
| AI returns an incomplete storyboard | It is checked before it is shown and requested again, up to 3 times |
| Storyboard changed while a video is being created | The running video uses the approved version. The change becomes a new version |
| Create button pressed twice | Only one job starts |

**Done when** the storyboard is within 10% of the chosen length and needs one approval.

### 4. Motion graphic generation

**What it does**

- V1 has nine fixed templates (title, key points, step-by-step flow, comparison, chart, timeline, big number, icon with text, and closing) and one flexible drawing scene.
- In a drawing scene, AI arranges ready-made animated parts, such as a person, sun, wave, arrow or label, to fit the topic. It starts with about 25 parts and uses at most 8 in one scene.
- AI picks a template or a drawing for each scene and fills in its text, numbers, icons and cues.
- Drawings are checked automatically: parts stay inside the safe area and labels do not overlap.
- The clean, minimal look uses a light background, dark text, one accent colour, one font family and plenty of space.
- Movement is calm: fade, slide, draw and grow. Nothing flashes.
- Important content stays away from the top, bottom and right edge, where Instagram places its own buttons and text.
- Icons come from a free icon set. Every picture is a drawing or an icon. V1 does not generate images with AI.

**Edge cases**

| Situation | What happens |
| --- | --- |
| A drawing fails its checks 3 times | The scene falls back to “icon with text” or “key points” |
| Same template three times in a row | AI chooses a different suitable one for variety |
| Chart without real numbers | AI does not invent data. It uses a diagram or asks for numbers |
| Chart has too many items | The largest are kept, and the rest are grouped as “Other” |
| Very long word or unusual symbol | Text wraps safely. A backup font covers missing symbols |
| Formula or code in the topic | Short ones are shown as clean text. Longer ones are explained in words |
| Topic involves a real person, brand or logo | AI uses a neutral icon instead of a likeness or logo |

**Done when** all on-screen text is readable on a phone, matches the storyboard and stays inside the safe area.

### 5. AI voiceover and synchronization

**What it does**

- The user chooses from 4 to 6 English voices, each with a saved sample that costs nothing to replay.
- The voice is generated one scene at a time, so one scene can be redone alone.
- Each scene passes context to the next, so the tone stays even.
- The timings returned with the audio set the animations, captions and scene lengths.
- Loudness is evened out across scenes, with a short pause between them.
- V1 has no background music.

**Edge cases**

| Situation | What happens |
| --- | --- |
| Voice step fails or runs out of memory | That scene is tried again on a larger background machine. Finished scenes are kept |
| Voice is changed after the video is made | The whole narration is made again, because two voices must not be mixed in one video |
| One scene has a long narration | It is split at the end of a sentence and joined again, so the voice does not rush |
| Word pronounced wrongly | The user types how it should sound. The caption keeps the correct spelling, and the fix is remembered |
| Numbers, dates and abbreviations | They are written as spoken words for the voice and shown normally on screen |
| Timings are missing or do not match | The audio is requested again. If that fails, cues are spread by word count and the scene is marked for checking |
| Real audio is longer than estimated | Scene lengths stretch to fit. Above 99 seconds in total, the user is asked to shorten it |
| Too many requests at once | Requests wait in line and are tried again |

**Done when** each animation starts within 0.2 seconds of its word.

### 6. Automated captions

**On the video**

- Captions use the approved narration text, not a guess from the audio, so the spelling is right.
- They show up to two lines at a time and highlight the word being spoken.
- They are on by default. Turning them off makes a new version of the video.

**For the Instagram post**

- AI writes a first line that hooks, a short summary, a call to action and 3 to 5 relevant hashtags.
- The user can edit it, ask for another version or write their own.
- Instagram allows [2,200 characters, 30 hashtags and 20 mentions](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media). The app counts them and stops a post that goes over.

**Edge cases**

| Situation | What happens |
| --- | --- |
| Caption would cover a diagram | Every template and drawing reserves space for captions |
| Narration edited after creation | That scene’s voice and captions are both rebuilt |
| Video changes after the post caption was written | An unedited caption is refreshed. An edited one is kept, with a suggestion to review it |
| Post caption is empty | Posting is allowed after a reminder |

**Done when** on-video captions match the narration word for word.

### 7. Conversational revision

**What it does**

- A chat box sits beside the storyboard and the finished video. The user can select a scene first or name it.
- Before a finished video is rebuilt, AI shows in one line what will change. The user confirms with one press.
- Each change creates a version. Undo returns to any earlier version without making it again.

| Request | What is rebuilt |
| --- | --- |
| “Use a chart in scene 3” | That scene’s visual |
| “Make scene 2 simpler” | That scene’s narration, voice, visual and captions |
| “Use a different voice” | All voice, captions and timing. Visual designs stay |
| “Make it 30 seconds” | The storyboard, which needs approval again |
| “Change the accent colour” | All visuals. The voice stays |

**Edge cases**

| Situation | What happens |
| --- | --- |
| Unclear request, such as “make it better” | AI asks one short question with two or three suggestions |
| Scene does not exist | AI says how many scenes there are and asks which one |
| Several changes in one message | They are listed and applied together as one version |
| Request conflicts with an earlier one | The latest request wins, and AI mentions the conflict |
| Request is outside V1, such as an avatar or another language | AI says it is not available and offers the closest option |
| New request while a change is being made | It waits in line and can be cancelled |
| Change fails | The last good version stays in place |
| Change would make the video too long | AI warns before rebuilding |
| Change would alter a checked fact | The new claim is flagged again |

**Done when** a request about one scene leaves the content of all other scenes unchanged.

### 8. Video preview and export

**What it does**

- The finished video plays in the app, with controls to jump to a scene.
- Downloads are MP4, 1080 × 1920, 30 frames a second, with H.264 video and AAC audio.
- Files are named with the title and date.
- The user can pick any frame as the cover. The title scene is suggested.

**Edge cases**

| Situation | What happens |
| --- | --- |
| Video does not load | The player offers to reload. The file itself is checked before it is called ready |
| Finished file is silent, black or the wrong length | Automatic checks catch it, and the last step runs again |
| Preview is out of date | It is marked “changes not included yet” and cannot be approved |
| Download link expires | A new link is made when the user presses download again |
| Storage is nearly full | At 80% of the storage or transfer limit, the user is warned and shown which old versions can be removed. At 95% new videos and downloads pause, because going over would block every file for 30 days |

**Done when** the downloaded file is the same file that gets posted.

### 9. Instagram connection and publishing

**What it does**

- Each account connects its own Instagram business or creator account through Meta’s own sign-in page. The app never sees the Instagram password.
- Shows the connected account name before every post.
- Posts the video as a Reel as soon as the user presses “Post now”.
- Marks posts as AI-generated by default. The user can change this for each post.
- Saves the link to the published post.

**How a post is published**

1. Check the approval, connection, caption, file and daily limit.
2. Give Instagram a temporary link to the file. This happens at posting time, because Instagram’s prepared uploads [expire after 24 hours](https://developers.facebook.com/documentation/instagram-platform/content-publishing).
3. Wait until Instagram has processed the file.
4. Publish, then save the post link and time.

**Edge cases**

| Situation | What happens |
| --- | --- |
| Personal Instagram account | The app explains how to switch to a free creator account, then tries again |
| Permission refused or window closed | Nothing is connected, and the user can try again |
| Connection expires | It lasts [60 days](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login) and is renewed automatically each week. If renewal fails, the user is asked to reconnect |
| Password changed or access removed on Instagram | Posting is off until the user reconnects. Approved videos are kept |
| A different account is connected | Posting is off until the user confirms the new account |
| No clear answer after publishing | The app checks Instagram first and never retries blindly, so nothing is posted twice |
| Instagram is still processing | The app checks every minute. After 15 minutes it asks the user to look |
| Instagram rejects the file | The reason is shown, and the file is rebuilt once with safe settings |
| Instagram is unavailable when posting | The app retries for up to 2 hours, then marks the video as needing attention |
| Post deleted later on Instagram | The app keeps its copy and marks the link as unavailable when it is next checked |
| Same video posted again | The user must confirm that a second post is intended |

**Done when** an approved video appears exactly once on Instagram after “Post now”.

### 10. Reliable generation and autosave

**What it does**

- Every edit is saved within 2 seconds, with a small “Saved” sign.
- Each finished step is stored, so a retry continues from the failed step.
- Failed steps are tried again up to 3 times, with a longer wait each time.
- Creation continues when the page is closed or the computer is off.
- Before starting, the app checks that each service is connected and has enough allowance.

**Edge cases**

| Situation | What happens |
| --- | --- |
| Internet drops while editing | Changes are kept in the browser and saved when the connection returns. A “Not saved yet” sign is shown |
| Browser closes or crashes | At most the last 2 seconds of typing are lost |
| A service is down | The step waits and retries. After that, the user sees which service failed and a retry button |
| A service’s limit is reached | The user sees which limit it is and when it resets. Work resumes from the same step |
| Service key is wrong or expired | No retries are wasted. The user is told which key to replace in the setup |
| One scene keeps failing | Other scenes finish. The user can retry, change or remove that scene |
| Job stops reporting progress | After 10 minutes without progress, it is restarted from the last finished step |
| User cancels | The current step stops, and finished parts are kept |
| Several videos started together | One is created at a time in V1. The rest wait in line |
| Trigger.dev’s monthly allowance runs out | New videos and posting from the app stop. The user is warned at 80%, and videos can still be downloaded and posted by hand |
| Database is paused after 30 days without use | The app explains how to resume it. A weekly check keeps it active |

**Done when** closing the browser or losing any one step midway loses no finished work.

## How voice and motion stay in sync

The voiceover is made first and the animation is timed to it.

1. AI writes each scene as narration plus a list of visual cues, each tied to a word or phrase.
2. Kokoro makes the audio and [reports when each word is spoken](https://github.com/remsky/Kokoro-FastAPI).
3. The system converts those timings into a start time for each cue and caption.
4. The templates and drawings play at those times, and scene length follows the audio.
5. The scenes, voice and captions are rendered into one vertical video.

Templates keep text and charts readable and correct. Drawings cover topics that no fixed template fits, and either kind of scene can be rebuilt alone. Fully AI-generated video clips are left for later. The main cost of this choice is design work: the quality of the templates and drawing parts decides how good the videos look. Drawings made by AI are untested, so they are tried on three new topics first.

## Video creation workflow

Each step saves its result before the next one starts. Drawings and icons are ready-made parts, so there is no separate step for pictures.

| Step | What happens | Saved result | If it fails |
| --- | --- | --- | --- |
| 1. Check | Confirms approval, length, connections and remaining allowance | The locked storyboard version | Creation does not start, and the reason is shown |
| 2. Voice | Makes audio and timings for each scene | One audio file and its timings per scene | Retry that scene, then use a larger background machine |
| 3. Timing | Turns word timings into start times for motion and captions | A timing plan for the video | Space the cues by word count and mark the scene |
| 4. Build | Fills the templates and drawings with text, icons and timings | The full video plan | Use a fixed template instead |
| 5. Render | Turns the plan into one MP4 with voice and captions | The video file and thumbnail | Retry the render only |
| 6. Verify | Checks length, size, picture and sound | The result of the checks | Render again once, then ask for attention |

After a change to one scene, steps 2 to 4 run for that scene only. Step 5 then renders the whole video again, because the final file is a single video.

## Saved data

MongoDB stores text and settings, and Vercel Blob stores files. Files are never put in MongoDB, because its free plan holds only 0.5 GB.

| Record | What it holds |
| --- | --- |
| Account | Email, password hash, whether the account is active, default voice and length |
| Video | The account it belongs to, title, status, chosen length and voice, current version, dates |
| Version | Storyboard, narration, scene designs, timings, checked claims and approval time |
| Chat message | The request, the AI’s answer and the version it created |
| Job | Current step, number of tries, errors and finished parts |
| Post | Instagram caption, cover, time posted, result, link |
| Instagram connection | Account name, encrypted access key and its expiry date |
| Usage | AI requests, background work and file storage used this month |

### How long files are kept

- The latest three finished versions of each video are kept. Older video files are removed, but their storyboards stay, so they can be made again.
- The version that was posted is always kept.
- Audio is kept while any saved version uses it.
- Videos in the bin are erased after 30 days.
- A copy of the database is saved to Vercel Blob every week, and the latest four copies are kept.

## Privacy and security

- Each account sees only its own videos, files and Instagram connection. The server checks this on every request.
- Service keys stay on the server and are never sent to the browser or saved in the code.
- The Instagram access key is encrypted. Of each password only a scrambled version (a hash) is stored.
- Files are private and are opened through links that expire. Instagram receives a link that lasts a few hours.
- Error messages and logs never contain keys or passwords.
- Google [may use text sent through the free Gemini tier](https://ai.google.dev/gemini-api/terms_preview) to improve its products, except in the EU, UK and Switzerland. Private information should not be pasted into the app.
- The app has no usage limits of its own. The services still apply their own content rules, so some topics may be declined.

## Limits and cost

The free setup costs nothing until a limit is reached. The one to watch is Trigger.dev’s $5 of monthly usage, because it runs both the voice and the rendering. Timings from the samples suggest it covers about 70 to 220 videos a month. This is an estimate until it runs on Trigger.dev itself.

| Limit | Effect | First paid step |
| --- | --- | --- |
| Trigger.dev usage | About 70 to 220 videos a month (estimate) | A paid plan |
| Vercel file storage | Up to about 170 finished videos. The samples were 4 and 6 MB each. Audio and older versions use space too | None yet. Files move to Cloudflare R2, which has 10 GB free |
| Gemini requests | Storyboards wait for the daily reset | Pay for each request |

The app warns at 80% of any monthly limit it can measure. Nothing is upgraded or bought automatically.

### Rules that come with the free plans

- Kokoro has an [open licence](https://huggingface.co/hexgrad/Kokoro-82M) that allows commercial use, and it needs no credit in the post.
- Google’s [Gemini terms](https://ai.google.dev/gemini-api/terms) require the paid plan when an app is made available to people in the EU, UK or Switzerland. This has to be settled before friends there are added.
- Vercel’s free plan is [only for personal or non-commercial use](https://vercel.com/legal/terms).
- Selling the product or using it for paid work therefore needs paid plans first.

## Instagram rules

- The connected account must be a [business or creator account](https://developers.facebook.com/documentation/instagram-platform/overview). This is a type of Instagram account and does not need a registered business.
- Posting to Micky’s own account should not need Meta’s app review or business verification, because Meta’s default access covers accounts you own or manage. This is tested early in the build.
- Opening the app to other people will need both, including a verified business.
- Reels can be [3 seconds to 15 minutes long and up to 300 MB](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media), so V1 videos fit easily.
- Instagram [limits the reach of realistic AI posts without a label](https://thenextweb.com/news/instagram-ai-label-realistic-images-recommendations). Clearly animated content does not need one, but the app adds it by default to be open about it.

## Main risks

| Risk | Response |
| --- | --- |
| Videos look generic | Both sample videos are approved. AI-made drawings are tested on three new topics before the full app is built |
| Motion drifts from the voice | Time every animation from the voice’s own timings, and measure it on the samples |
| AI explains something wrongly | Flag uncertain claims and require storyboard approval |
| Kokoro sounds less natural than hoped | Compare its English voices on the samples and pick the best. A paid voice can replace it later |
| Voice or rendering is too slow or costly on Trigger.dev | Measure it in the first stage. Running them on Micky’s computer is the fallback, but it must then be on |
| Instagram posting fails | Test the connection early and always offer download |
| A free plan changes | Keep each service replaceable, so one can be swapped without rebuilding the app |

## Not in V1

**Planned for V2:** active accounts for friends, sign-up for other people, billing and Meta approval.

**Later, with no date set:**

- Scheduled posts
- Alerts outside the app, such as email
- AI-generated pictures inside videos
- Full AI video clips, avatars and voice cloning
- TikTok, YouTube and other platforms
- Languages other than English
- More visual styles
- Automatic series that post without approval
- Team accounts, brand features and performance statistics

## How V1 will be judged

These are proposed targets, to be adjusted after the first sample videos.

| Measure | Target |
| --- | --- |
| Idea to finished video | Under 15 minutes |
| Storyboard appears | Within 60 seconds |
| A 60-second video is created | Within 8 minutes |
| A one-scene change is ready | Within 4 minutes |
| Motion compared with the voice | Within 0.2 seconds |
| Videos approved after at most one round of changes | At least 7 in 10 |
| Videos created and posted in a row without losing work | 10 |

### Tests before V1 is finished

- [ ] Make a 30, a 60 and a 90-second video from start to finish.
- [ ] Make videos from a topic, from pasted notes and from an AI idea.
- [ ] Use every template and several drawings at least once, and check that the videos are readable on a phone.
- [ ] Go from an idea to a finished post on a real phone.
- [ ] Change one scene and confirm that the others stay the same. Then undo it.
- [ ] Close the browser during every creation step and confirm that work continues.
- [ ] Make each service fail on purpose and check the message and the retry.
- [ ] Make the voice step fail midway and confirm that finished scenes are kept.
- [ ] Post an approved video and confirm that it appears on Instagram.
- [ ] Interrupt a post after it is sent and confirm that it appears only once.
- [ ] Remove the app’s access on Instagram, then reconnect and post.
- [ ] Edit an approved video and confirm that it needs approval again before posting.
- [ ] Switch a second test account off, and confirm that it is signed out and not let in.
- [ ] Use a second test account and confirm that neither account can open the other’s videos, files or Instagram connection.
- [ ] Restore a deleted video, and restore the database from a copy.

## Build plan

| Stage | What is built | Finished when |
| --- | --- | --- |
| 1. Drawings | Drawing scenes written by Gemini for three new, unrelated topics. A test of Kokoro and rendering on Trigger.dev, and a test post to Instagram | Micky likes the drawings on all three topics, and the sync target is met |
| 2. Foundation | Email and password sign-in, separate accounts, dashboard, saved data and file storage | Work survives closing the browser |
| 3. Storyboard | Idea planning, storyboard, editing and flagged claims | An idea becomes an approved storyboard |
| 4. Video | The full creation workflow, templates, drawings, preview and download | A 90-second video is created without help |
| 5. Revision | Chat changes, versions and undo | One scene changes without affecting the others |
| 6. Instagram | Connect, post now and reconnect | An approved video appears on Instagram once |
| 7. Final checks | Every test above and ten real videos | All tests pass |

## What Micky needs to set up

- [ ] A Google AI Studio key for Gemini
- [ ] A MongoDB Atlas account with a free database
- [ ] A Trigger.dev account
- [ ] A Vercel account for hosting and files
- [ ] An Instagram creator or business account
- [ ] A Meta developer account with an app for that Instagram account

Keys are entered in the app’s private settings during setup. They must never be sent in chat or written in this document.

## Open decisions

Building can start with the suggested answers.

- [ ] Accent colour: blue is suggested for the first sample videos.

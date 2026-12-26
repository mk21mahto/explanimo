# Explanimo API and database design, V1

23 December 2026

Explanimo V1 has 10 database collections and 41 API endpoints. This document is detailed enough to build from, and it expands the [system design](system-design.md) that Micky approved on 23 December 2026. The screen design comes next and may still change some endpoints.

**One account belongs to one person.** People sign in with an email and a password, and nobody else can open their account or dashboard. The design supports many accounts from the start, but only Micky’s is active in V1.

# Part 1: Database

## How the collections relate

![Nine collections, all reached from the account and the video](diagrams/collection-relationships.png)

*Nine collections, all reached from the account and the video (relationships · every arrow means one record can have many of the other)*

`signInTries`, added on 25 December 2026, is not in the picture. It stands alone and is not linked to an account.

- **Scenes live inside a version.** They are always read and saved together, so they need no collection of their own.
- **Files are never in the database.** Records hold only the file’s name and which store holds it, such as Vercel Blob. This makes a later move to Cloudflare R2 easy.
- **Size is not a worry.** The sky sample’s full plan takes 13 KB, so the free 0.5 GB holds well over 10,000 versions.

## Every collection in detail

Every record also has an `_id`. A question mark after a field name means it can be missing. “Id” is a MongoDB ObjectId, and all dates are stored in UTC.

### accounts

| Field | Type | Meaning and rules |
| --- | --- | --- |
| `email` | text | In lower case, unique |
| `passwordHash` | text | Made with scrypt and a random salt. The password itself is never stored |
| `timeZone` | text | For example `Asia/Tokyo` |
| `defaults` | object | `voice` (`af_heart`), `targetSeconds` (30, 60 or 90) |
| `pronunciations` | list | `word` and `say` pairs, up to 200, used in every new video |
| `name` | text | Typed at sign-up, shown in the menu |
| `disabledAt?` | date | Only present when the account is switched off. It then cannot sign in, and its sessions end |
| `lastSignInAt` | date | Shown in Settings |
| `createdAt`, `updatedAt` | date |  |

### sessions

| Field | Type | Meaning and rules |
| --- | --- | --- |
| `accountId` | Id | Who is signed in |
| `tokenHash` | text | Hash of the cookie value, unique |
| `device` | text | Browser name, shown in Settings |
| `createdAt`, `lastSeenAt` | date |  |
| `expiresAt` | date | 30 days ahead. MongoDB deletes the record by itself afterwards |

### signInTries

| Field | Type | Meaning and rules |
| --- | --- | --- |
| `_id` | text | Hash of the email, the network address, or both together |
| `about` | text | Hash of the email or the address, so a password reset can clear its tries |
| `count` | number | Tries so far. The limits are 5 for one email from one address, 30 for an address and 100 for an email. Sign-ups have their own count, 30 for an address |
| `expiresAt` | date | 15 minutes after the first try. MongoDB deletes the record by itself afterwards |

### videos

| Field | Type | Meaning and rules |
| --- | --- | --- |
| `accountId` | Id | Owner |
| `requestId` | text | Sent by the browser, unique, so a double click makes one video |
| `title` | text | 1 to 100 characters |
| `status` | choice | `idea`, `storyboard`, `creating`, `ready`, `publishing`, `posted`, `needs_attention` |
| `attention?` | object | `code`, `message`, `since`, and the `jobId` or `postId` that caused it |
| `targetSeconds` | number | 30, 60 or 90 |
| `lengthChosen?` | yes or no | Yes when the length was sent with the new video or saved with the chosen idea. The app always does one of these, so the length on screen counts. Otherwise it follows the idea that is saved |
| `voice` | choice | `af_heart` in V1. The list can grow |
| `idea` | object | `topic` (what the person typed: a question, a rough idea or pasted notes, up to 10,000 characters), `angle?` (`title`, `hook`, `mainPoint`, `seconds`) |
| `currentVersionId?` | Id | The version the screens show |
| `lastVersionNumber` | number | The next version takes this plus 1 |
| `copiedFrom?` | Id | The video this was duplicated from |
| `createdAt`, `updatedAt` | date | `updatedAt` sorts the dashboard |
| `deletedAt?` | date | In the bin since this date. Erased after 30 days |

### versions

A version holds the content (what Micky approves) and the results (what the worker adds). Locking freezes the content. The worker can still add results.

| Field | Type | Meaning and rules |
| --- | --- | --- |
| `videoId`, `number` | Id, number | Unique together: 1, 2, 3 and so on |
| `basedOn?` | Id | The version it was made from |
| `source` | choice | `storyboard`, `edit` or `change` |
| `summary?` | text | What a change by chat did, in one sentence |
| `state` | choice | `draft` or `locked` |
| `saveNumber` | number | Goes up by 1 with each autosave |
| `targetSeconds`, `voice`, `accentColour`, `captionsOn` | mixed | The settings used for this version |
| `scenes` | list | 1 to 12 scenes, described below |
| `claims` | list | `id`, `sceneId`, `text`, `reason`, and `state` (`open`, `checked`, `removed`) |
| `estimatedSeconds` | number | From the word count: 2.5 words a second, and at least 3 seconds for each scene |
| `lockedAt?`, `approvedAt?` | date | Storyboard approved, then video approved |
| `result?` | object | `videoFile`, `thumbnailFile`, `bytes`, `seconds`, `sceneTimes` (`sceneId`, `start`, `end`), `renderedAt`, `filesRemovedAt?`. An editable copy starts without it |
| `checks?` | object | `length`, `size`, `sound`, `picture`, each passed or not |
| `createdAt`, `updatedAt` | date |  |

Each entry in `scenes`:

| Field | Type | Meaning and rules |
| --- | --- | --- |
| `id` | text | Stays the same across versions, so a change can name its scene |
| `visual` | choice | `title`, `key_points`, `steps`, `comparison`, `chart`, `timeline`, `drawing`, `big_number`, `icon`, `closing` |
| `heading?` | text | At most 45 letters can be typed. The heading of the first scene is the title that the video shows |
| `narration` | text | What the voice says. `{$100\|one hundred dollars}` shows the first part and speaks the second |
| `props` | object | The template’s own text and numbers. Each visual has its own Zod definition |
| `cues` | object | Templates only: a cue name and the spoken phrase that starts it |
| `parts?`, `moves?` | list | Drawing scenes only: up to 8 parts, and movements tied to phrases. When the narration is edited, a movement keeps its place in the sentence |
| `background?`, `ground?` | choice | Drawing scenes only: the colours behind the drawing |
| `silentSeconds?` | number | For a scene without narration, up to 3 |
| `voiceResult?` | object | Added by the worker: `file`, `fingerprint`, `seconds`, `words` (`text`, `start`, `end`) |
| `start?`, `end?`, `cueTimes?` | number, object | Added by the worker: the scene’s place in the video |
| `marks` | list | `timing_estimated`, shown as a small warning |

### jobs

| Field | Type | Meaning and rules |
| --- | --- | --- |
| `videoId`, `versionId?` | Id | What the job works on |
| `kind` | choice | `write_storyboard`, `apply_change`, `make_video` |
| `messageId?` | Id | The chat request behind an `apply_change` job, or the suggestion that a `make_video` job carries out |
| `state` | choice | `queued`, `running`, `done`, `failed`, `cancelled` |
| `active` | yes or no | Yes while queued or running. Only one active job per video |
| `slot?` | text | Set to `video` while a `make_video` job runs. Only one job can hold it, across all accounts |
| `currentStep?` | choice | `check`, `voice`, `timing`, `build`, `render`, `verify` |
| `steps` | list | `name`, `state`, `tries`, `startedAt?`, `finishedAt?` |
| `sceneProgress` | list | `sceneId` and `voice`, which is waiting, working, done or failed |
| `cancelRequested` | yes or no | The worker checks this between steps |
| `triggerRunId?` | text | The run on Trigger.dev |
| `lastProgressAt` | date | Older than 10 minutes means stuck |
| `rendered?` | number | How much of the picture is made, from 0 to 1 |
| `error?` | object | `code`, `message`, `service?`, `canRetry`, `resetsAt?` |
| `createdAt`, `finishedAt?` | date |  |

### messages

| Field | Type | Meaning and rules |
| --- | --- | --- |
| `videoId`, `versionId?` | Id | The video, and the version on screen at the time |
| `place` | choice | `idea`, `storyboard` or `review` |
| `role` | choice | `user` or `assistant` |
| `text` | text | Up to 10,000 characters |
| `angles?` | list | Three suggested angles, in the idea chat |
| `change?` | object | `state` (`proposed`, `applied`, `dismissed`), `summary`, `content` (all scenes and claims of the new version), `seconds` (how long it will be), `resultVersionId?` |
| `createdAt` | date |  |

### posts

| Field | Type | Meaning and rules |
| --- | --- | --- |
| `videoId`, `versionId` | Id | Exactly which file is posted |
| `connectionId?` | Id | The Instagram account it goes to |
| `state` | choice | `draft`, `publishing`, `posted`, `failed`, `unclear` |
| `active` | yes or no | Yes until posted. Only one active post per version |
| `caption`, `captionEdited` | text, yes or no | Up to 2,200 characters with hashtags. An edited caption is never replaced automatically |
| `hashtags` | list | 3 to 5 suggested, up to 30 allowed |
| `coverSecond` | number | The frame used as cover |
| `aiLabel` | yes or no | Yes by default |
| `triggerRunId?` | text | The publishing run on Trigger.dev |
| `claimedBy?`, `claimedAt?` | text, date | The one run allowed to publish |
| `instagramUploadId?` | text | Saved before publishing |
| `publishSentAt?` | date | Set just before the publish call |
| `instagramPostId?`, `postLink?`, `publishedAt?` | mixed | The result |
| `linkWorks?`, `linkCheckedAt?` | yes or no, date | Whether the post still exists |
| `error?` | object | Same shape as in `jobs` |
| `createdAt`, `updatedAt` | date |  |

### connections

| Field | Type | Meaning and rules |
| --- | --- | --- |
| `accountId` | Id | Owner |
| `instagramId`, `userName` | text | Shown before every post |
| `state` | choice | `active`, `expired`, `removed` |
| `encryptedToken` | object | `data`, `iv`, `tag`, `keyVersion` (AES-256-GCM). Never sent to the browser |
| `scopes` | list | What the person allowed on Meta’s page |
| `expiresAt`, `renewedAt` | date | Lasts 60 days, renewed weekly |
| `createdAt` | date |  |

### usage

Each account has its own record, and no account has a monthly limit. The free plans’ limits are shared by the whole app, so the 80% warning and the 95% stop add all accounts together.

| Field | Type | Meaning and rules |
| --- | --- | --- |
| `accountId`, `month` | Id, text | Unique together, for example `2026-12` |
| `workerSeconds` | object | Seconds per machine size |
| `estimatedCost` | number | US dollars of the free $5 |
| `days` | object | For each date: `aiRequests`, because that limit resets daily |
| `storedBytes` | number | This account’s files, recounted every day. New videos stop at 95% of the shared 1 GB |
| `uploads` | number | Files saved this month. Vercel allows 2,000 free |
| `updatedAt` | date |  |

## Indexes and safety rules

The most important rules are enforced by the database itself, so a bug in the app cannot break them.

| Collection | Index | Kind | What it is for |
| --- | --- | --- | --- |
| accounts | `email` | Unique | Sign-in, and one account per email |
| sessions | `tokenHash` | Unique | Checking the cookie |
| sessions | `expiresAt` | Deletes when expired | Automatic sign-out |
| sessions | `accountId` | Normal | Ending every session of a disabled account |
| signInTries | `expiresAt` | Deletes when expired | Forgetting old tries |
| videos | `accountId`, `updatedAt` (newest first) | Normal | Dashboard |
| videos | `accountId`, `status`, `updatedAt` | Normal | Dashboard filter |
| videos | `accountId`, `requestId` | Unique | A double click makes one video |
| videos | `deletedAt` | Only where present | Emptying the bin |
| versions | `videoId`, `number` (highest first) | Unique | Version history |
| messages | `videoId`, `_id` (newest first) | Normal | Chat history |
| jobs | `videoId` | Unique where `active` is yes | One active job per video |
| jobs | `videoId`, `_id` (newest first) | Normal | The newest job of a video |
| jobs | `slot` | Unique where present | One video made at a time |
| jobs | `state`, `createdAt` | Normal | Next job in line |
| jobs | `state`, `lastProgressAt` | Normal | Finding stuck jobs |
| posts | `versionId` | Unique where `active` is yes | One active post per version |
| posts | `state`, `updatedAt` | Normal | Finding posts that stopped midway |
| posts | `videoId`, `createdAt` | Normal | Post history |
| connections | `accountId`, `instagramId` | Unique | One record per Instagram account |
| usage | `accountId`, `month` | Unique | One record per account and month |

### The four critical writes

**Autosave.** It succeeds only if nobody saved in between. No match means a conflict, and nothing is overwritten.

```js
versions.findOneAndUpdate(
  { _id, state: "draft", saveNumber: 7 },
  { $set: { scenes, claims, updatedAt }, $inc: { saveNumber: 1 } }
)
```

**Create video.** One transaction locks the version, adds the job and changes the video’s status. Either all three happen or none do.

**Start the next video.** A queued job may run only if it can take the single `slot`.

```js
jobs.findOneAndUpdate(
  { _id, state: "queued" },
  { $set: { state: "running", slot: "video", lastProgressAt } }
)
```

**Claim a post.** Only one run can move it to `publishing`, so pressing “Post now” twice posts once.

```js
posts.findOneAndUpdate(
  { _id, state: { $in: ["draft", "failed"] } },
  { $set: { state: "publishing", claimedBy: runId, claimedAt: now, updatedAt: now } }
)
```

“Retry” uses the same write, starting from `failed`. An `unclear` post cannot be claimed until it is resolved.

### Test results

These rules ran on a real MongoDB on 23 December 2026, with 50 attempts at the same moment in each race.

| Test | Result |
| --- | --- |
| Same new video sent 50 times | 1 created |
| 50 active jobs for one video | 1 accepted, and a new one was allowed after it finished |
| 50 jobs racing for the single slot | 1 started, and the next started after it was freed |
| 50 autosaves from the same starting point | 1 saved |
| 50 runs claiming one post | 1 won. After a failure, 50 retries at once also had 1 winner |
| “Create video” pressed 50 times at once | 1 job |
| A failure in the middle of a transaction | Nothing was changed |
| Six main searches | All used an index |

The test used MongoDB 9.0, while Atlas’s free plan runs 8.0. The same test runs again on Atlas when the account exists.

## How statuses change

Only the changes described in this section are allowed. Anything else answers `wrong_status`.

### Video

![A video waits for approval at the two blue statuses](diagrams/video-status-changes.png)

*A video waits for approval at the two blue statuses (video status · 7 statuses, 10 changes)*

| No. | What causes it |
| --- | --- |
| 1 | The storyboard job saves its first draft |
| 2 | The user presses “Create video” |
| 3 | The finished file passes every check |
| 4 | The user confirms a chat change |
| 5 | The user makes an editable copy, which removes the approval. If an edited storyboard of this finished version was left before, that one comes back |
| 6 | A step fails after all its tries |
| 7 | The user presses “Retry” |
| 8 | The user presses “Post now” on an approved video |
| 9 | Instagram confirms the post |
| 10 | Posting fails or its result is unclear |

From a storyboard that was made from a finished video, the user can go back to Ready without making anything again. The edited storyboard stays saved.

Cancelling a running job returns the video to Storyboard, or to Ready if an earlier version was finished. Resolving a posting problem moves it from Needs attention to Posted or back to Ready. Making an editable copy of a posted video also leads to Storyboard, and the published post stays as it is.

### Post

![An unclear post is checked before anything is sent again](diagrams/post-status-changes.png)

*An unclear post is checked before anything is sent again (post status · 5 statuses, 7 changes)*

| No. | What causes it |
| --- | --- |
| 1 | The user presses “Post now” and one run claims the post |
| 2 | Instagram confirms, and the link is saved |
| 3 | Instagram clearly says it was not published |
| 4 | The user presses “Retry” |
| 5 | No clear answer after the publish call |
| 6 | A later check finds the post, or the user confirms it is there |
| 7 | The post is not there, so it can be tried again |

# Part 2: API

## Rules for every endpoint

- **Address and format.** Everything sits under `/api` and speaks JSON. Dates look like `2026-12-27T17:00:00Z`, and ids are 24 letters and digits.
- **Sign-in.** Every endpoint except sign-up and login needs the `explanimo_session` cookie. Without it the answer is `401`.
- **Disabled accounts.** Every request also checks that the account is not switched off. Otherwise all its sessions end and the answer is `401`.
- **Changes from other sites.** Any request that changes something is refused with `403` unless it comes from the app’s own address.
- **Ownership.** Someone else’s record answers `404`, as if it did not exist. Versions, messages, jobs and posts are checked through the video they belong to.
- **Checking.** Zod checks every request. Unknown fields are refused, so typing mistakes show up early.
- **Slow work.** Anything that takes longer than a few seconds answers `202` with a job. The browser then asks for the job every 2 seconds.
- **Repeated requests.** Requests that create something carry a `requestId`. Sending the same one again returns the first result.
- **Long lists.** They return 30 items and a `nextCursor`. Sending it back as `?cursor=` gives the next 30.

### One error shape

```json
{
  "error": {
    "code": "service_limit",
    "message": "Gemini's free limit for today is used up. It resets at 09:00.",
    "canRetry": true,
    "service": "gemini",
    "resetsAt": "2026-12-24T08:00:00Z"
  }
}
```

| Status | Code | When it happens |
| --- | --- | --- |
| 400 | `invalid_request` | A field is missing or wrong. `field` names it |
| 401 | `signed_out` | No session, or it has expired |
| 401 | `wrong_password` | The email or the password is not right. The answer never says which |
| 403 | `account_disabled` | The password is right, but the account is switched off |
| 403 | `wrong_origin` | The request came from another site |
| 404 | `not_found` | No such record, or it is in the bin |
| 409 | `email_taken` | This email already has an account |
| 409 | `save_conflict` | A newer save exists. The screen offers to load it, and keeps the unsaved edits in the browser until the person decides |
| 409 | `version_locked` | The version is approved. Make an editable copy instead |
| 409 | `job_running` | The video already has an active job |
| 409 | `wrong_status` | The action does not fit the video’s or post’s status |
| 409 | `too_late` | Publishing has already begun |
| 422 | `too_long` | The video would pass 99 seconds, or a caption passes Instagram’s limits |
| 422 | `claims_open` | Some claims are unchecked and Micky has not chosen to continue |
| 500 | `voice_missing` | The voice is not installed on this computer. The message names the command |
| 422 | `declined` | The AI service refused the topic |
| 424 | `not_connected` | Instagram is not connected, or needs reconnecting |
| 429 | `too_many_tries` | Too many wrong passwords or sign-ups. `resetsAt` says until when |
| 429 | `service_limit` | A free limit is used up. `service` and `resetsAt` say which and until when |
| 502 | `service_down` | An outside service is not answering |
| 500 | `internal` | Our own fault. It is saved in the log |

## Every endpoint

The error column lists only what is special to that endpoint. The general errors above apply everywhere. A question mark means optional.

### Login and account

| Endpoint | Request | Answer | Special errors |
| --- | --- | --- | --- |
| `POST /api/auth/signup` | `name`, `email`, `password` (12 to 128 characters), `timeZone?` | `201` `account`, and sets the cookie | `email_taken`, `too_many_tries` |
| `POST /api/auth/login` | `email`, `password` | `200` `account`, and sets the cookie | `wrong_password`, `account_disabled`, `too_many_tries` |
| `POST /api/auth/logout` | None | `204`, and clears the cookie |  |
| `GET /api/me` | None | `200` `account` |  |
| `PATCH /api/me` | `timeZone?`, `defaults?`, `pronunciations?` | `200` `account` |  |

### Videos

| Endpoint | Request | Answer | Special errors |
| --- | --- | --- | --- |
| `GET /api/videos` | `?status`, `?search`, `?bin=true`, `?cursor` | `200` `items`, `nextCursor`. Videos needing attention come first |  |
| `POST /api/videos` | `requestId`, `topic`, `targetSeconds?`, `voice?` | `201` `video` |  |
| `GET /api/videos/[id]` | None | `200` `video`, `version`, `job`, `post`: all a screen needs in one call |  |
| `PATCH /api/videos/[id]` | `title?`, `targetSeconds?`, `lengthChosen?`, `voice?`, `idea?` | `200` `video` | `wrong_status` |
| `DELETE /api/videos/[id]` | None | `204`. Moves it to the bin | `too_late` |
| `POST /api/videos/[id]/restore` | None | `200` `video` |  |
| `POST /api/videos/[id]/duplicate` | `requestId` | `201` `video`, as a new draft |  |
| `GET /api/videos/[id]/versions` | None | `200` `items`: number, date, summary, whether the file still exists |  |
| `POST /api/videos/[id]/undo` | `versionId` | `200` `video` | `job_running`, `wrong_status` |

### Idea and storyboard

| Endpoint | Request | Answer | Special errors |
| --- | --- | --- | --- |
| `GET /api/videos/[id]/messages` | `?place`, `?cursor` | `200` `items`, `nextCursor` |  |
| `POST /api/videos/[id]/chat` | `text` | `200` `message` with three angles, and `video`, see below | `declined`, `service_limit`, `service_down`, `wrong_status` |
| `POST /api/videos/[id]/storyboard` | `angle?` | `202` `job` | `job_running`, `service_limit` |

### Versions

| Endpoint | Request | Answer | Special errors |
| --- | --- | --- | --- |
| `GET /api/versions/[id]` | None | `200` `version` |  |
| `PATCH /api/versions/[id]` | `saveNumber`, `set` | `200` `saveNumber`, `estimatedSeconds`, `problems` | `save_conflict`, `version_locked` |
| `POST /api/versions/[id]/copy` | None | `201` `version`, editable. For a finished version, the edited storyboard that was left before, which can already be approved | `job_running`, `too_late` |
| `POST /api/versions/[id]/create-video` | `saveNumber`, `continueWithOpenClaims?` | `202` `job`. A second press returns the same job. After a failed or cancelled job it starts a new one | `save_conflict`, `too_long`, `claims_open`, `service_limit` |
| `POST /api/versions/[id]/changes` | `text` | `202` `job` | `job_running`, `wrong_status` |
| `POST /api/versions/[id]/approve` | None | `200` `video`, `post` with a suggested caption | `wrong_status` |
| `GET /api/versions/[id]/files` | `?download=true` | `200` links to video, thumbnail and voice, and `expiresAt` |  |
| `DELETE /api/versions/[id]/files` | None | `204`. Frees storage and keeps the storyboard | `wrong_status` for the current or posted version |
| `POST /api/versions/[id]/posts` | `requestId`, `confirmRepeat` | `201` `post`, for posting the same video again | `wrong_status` |

### Proposed changes

A chat change to a storyboard is applied at once as a new version. A change to a finished video is first shown as a proposal.

| Endpoint | Request | Answer | Special errors |
| --- | --- | --- | --- |
| `POST /api/messages/[id]/confirm` | None | `202` `job` | `wrong_status`, `job_running`, `too_long` |
| `POST /api/messages/[id]/dismiss` | None | `200` `dismissed` | `wrong_status` |

### Jobs

| Endpoint | Request | Answer | Special errors |
| --- | --- | --- | --- |
| `GET /api/jobs/[id]` | None | `200` `job`, with `placeInLine` while queued |  |
| `POST /api/jobs/[id]/cancel` | None | `200` `job`. It stops after the current step | `wrong_status` |
| `POST /api/jobs/[id]/retry` | None | `202` `job`, continuing from the failed step | `wrong_status`, `service_limit` |

### Posts

| Endpoint | Request | Answer | Special errors |
| --- | --- | --- | --- |
| `PATCH /api/posts/[id]` | `caption?`, `hashtags?`, `coverSecond?`, `aiLabel?` | `200` `post` | `too_long`, `too_late` |
| `POST /api/posts/[id]/caption` | `wish?`, such as “shorter” | `200` `post` with a new caption | `service_limit` |
| `POST /api/posts/[id]/publish` | None | `202` `post` | `not_connected`, `wrong_status` |
| `POST /api/posts/[id]/resolve` | `wasPosted`, `postLink?` | `200` `post`. Only for an unclear result | `wrong_status` |

### Instagram connection

| Endpoint | Request | Answer | Special errors |
| --- | --- | --- | --- |
| `GET /api/instagram` | None | `200` `connection` or nothing, never the key |  |
| `GET /api/instagram/connect` | None | `302` to Meta’s sign-in page |  |
| `GET /api/instagram/callback` | `code`, `state` from Meta | `302` back to Settings with the result | Shown in Settings |
| `DELETE /api/instagram` | None | `204`. Posting needs a new connection |  |

### Services and usage

| Endpoint | Request | Answer |
| --- | --- | --- |
| `GET /api/services` | None | `200` for each service: connected or not, and what to fix |
| `GET /api/usage` | None | `200` this month’s use, limits, reset times and warnings from 80% |

## Main endpoints with examples

### Autosave: `PATCH /api/versions/[id]`

The browser sends this at most once a second. If the answer gets lost, the same save can be sent again. `set` can hold `scenes`, `claims`, `accentColour` and `captionsOn`. A list is always sent whole.

```json
{
  "saveNumber": 7,
  "set": {
    "claims": [
      {
        "id": "c1",
        "sceneId": "violet",
        "text": "Sunlight has less violet in it",
        "reason": "A fact worth checking",
        "state": "checked"
      }
    ]
  }
}
```

The answer lists problems that would stop “Create video”, so the screen can show them at once:

```json
{
  "saveNumber": 8,
  "estimatedSeconds": 57,
  "problems": [
    { "code": "text_too_long", "sceneId": "air", "field": "heading" }
  ]
}
```

### Progress: `GET /api/jobs/[id]`

```json
{
  "job": {
    "id": "6b2c0e6f9a1d4c0012ab34cd",
    "kind": "make_video",
    "state": "running",
    "currentStep": "voice",
    "steps": [
      { "name": "check", "state": "done", "tries": 1 },
      { "name": "voice", "state": "working", "tries": 1 }
    ],
    "sceneProgress": [
      { "sceneId": "hook", "voice": "done" },
      { "sceneId": "colors", "voice": "working" }
    ],
    "error": null
  }
}
```

### Idea chat: `POST /api/videos/[id]/chat`

The person types what the video should be about, and every answer brings three ideas based on it. Until the first answer is saved, `text` is the topic itself and replaces the saved one, so a topic can be changed after a failed or declined try. Later ones are replies, such as “Suggest others”.

```json
{
  "message": {
    "id": "6b2c11d09a1d4c0012ab34ef",
    "role": "assistant",
    "text": "Good question. Here are three ways to explain it.",
    "angles": [
      {
        "title": "How does GPS know where you are?",
        "hook": "Your phone finds you by listening to space.",
        "mainPoint": "Signals from several satellites give one position",
        "seconds": 60
      }
    ]
  },
  "video": { "id": "6b2c0e6f9a1d4c0012ab34cd", "title": "How does GPS work?" }
}
```

The real answer has three angles and the whole video. It arrives in one piece, because the ideas are only useful when all three are complete. The question and the answer are saved together, so a failed try leaves nothing in the chat. The chosen idea is saved with `PATCH /api/videos/[id]`.

### A change request: `POST /api/versions/[id]/changes`

For a finished video, the job ends with a saved message like this. Nothing is rebuilt until Micky confirms it.

```json
{
  "role": "assistant",
  "text": "Scene 2 uses simpler words.",
  "change": {
    "state": "proposed",
    "summary": "Scene 2 uses simpler words.",
    "content": { "scenes": [], "claims": [] },
    "seconds": 56.4
  }
}
```

In a real message, `content` holds every scene of the new version. If the wish is unclear or not possible, the message has only `text`, with a question or the closest thing that is possible.

### What is sent to Instagram

The worker, not the API, makes these calls. The [official parameters](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media) cover everything the Publish screen offers.

| Step | Instagram call | Main values |
| --- | --- | --- |
| 1. Hand over the file | `POST /<instagramId>/media` | `media_type=REELS`, `video_url`, `caption`, `thumb_offset` (cover), `is_ai_generated` (AI label) |
| 2. Wait | `GET /<uploadId>?fields=status_code` | Once a minute until `FINISHED` |
| 3. Publish | `POST /<instagramId>/media_publish` | `creation_id` |
| 4. Get the link | `GET /<postId>?fields=permalink` | Saved as `postLink` |

## Which screen uses what

This table is the starting point for the screen design. If a screen turns out to need something that is not here, the API changes to fit the screen.

| Screen | Loads | Micky’s actions |
| --- | --- | --- |
| Sign in | Nothing | log in, create an account |
| Dashboard | `GET /api/videos` | new video, search, filter, duplicate, delete |
| Idea | `GET /api/videos/[id]`, messages | chat, pick an angle, write the storyboard |
| Storyboard | `GET /api/videos/[id]`, messages | autosave, chat change, create video, undo, back to the finished video |
| Creating | `GET /api/jobs/[id]` every 2 seconds | cancel, retry |
| Review | `GET /api/videos/[id]`, versions, files, messages | chat change, confirm or dismiss, editable copy, undo, download, approve |
| Publish | `GET /api/videos/[id]`, `GET /api/instagram`, files | edit caption, new caption, cover, post now, retry, resolve |
| Settings | `GET /api/me`, `GET /api/instagram`, `GET /api/services`, `GET /api/usage`, `GET /api/videos?bin=true` | defaults, pronunciations, connect or disconnect Instagram, restore from the bin, free storage, log out |

## What changed from the system design

This document is the more exact one, so it wins where the two differ.

- **Files.** Links now come from the version (`/api/versions/[id]/files`), because there is no separate file collection.
- **Posts.** Approving a video creates a draft post. “Post now” is its own endpoint with clear errors. Micky left scheduling out of V1, so it has no endpoints or fields yet.
- **Chat changes.** Confirm and dismiss were added, because the requirements ask for one confirmation before a finished video is rebuilt.
- **Email and password.** On 25 December 2026 Micky chose these in place of Google sign-in. `signInTries` and three error codes were added for them.
- **Open sign-up.** Any email can create an account. Micky removed the list of allowed emails on 25 December 2026, because the app stays private.
- **Switched-off accounts.** `disabledAt` was added on 25 December 2026, because Micky asked for protection against disabled accounts. There is no screen for it in V1. `npm run account` switches an account off or on, and resets a forgotten password.
- **Ideas from the topic.** On 25 December 2026 Micky asked that “Give me ideas” returns three ideas based on what the person typed. The answer is no longer streamed, and `notes` became part of `topic`.
- **Storyboards, first part.** Built on 25 December 2026. Until the worker exists, the app itself runs the `write_storyboard` job, and a job that has been quiet for 2 minutes counts as failed. Chat changes, adding an empty scene and going back to an older version are not built yet. `props`, `cues`, `marks`, `accentColour` and `captionsOn` are saved once something uses them.
- **Making the video, first part.** Built on 26 December 2026, on this Mac only.
  - The app starts a separate program for each `make_video` job instead of a Trigger.dev task. It reports every 3 seconds, and 2 quiet minutes mean that it died.
  - `currentStep` is `voice`, `timing`, `render` or `verify`. `steps`, `cancelRequested` and `triggerRunId` are not used yet. Cancelling ends the job at once, and the worker notices within 3 seconds.
  - Cancelling always returns to Storyboard, with the storyboard still approved. There is no `retry` endpoint: `create-video` starts again and finds the voices that were already made.
  - Files are kept in `data/files`, so their `store` is `mac`. `GET /api/versions/[id]/files/[name]` sends `video.mp4` or `thumbnail.jpg` to their owner, in parts if the player asks. It takes the place of links that expire. With `?download=true` the browser saves the video, named after its title and the day it was made.
  - The words of a scene and their times are saved next to its sound, not in the version. So `voiceResult`, `cueTimes`, `marks` and `checks` are not saved.
  - Captions are always on. Approving the finished video is not built yet.
- **Changes by chat, first part.** Built on 26 December 2026, for finished videos only. The chat beside the storyboard is not built yet.
  - The app itself runs the `apply_change` job. Gemini names only the scenes that are different, and the app puts them into the video, so the other scenes cannot change. One change uses at most 3 Gemini requests, and usually 1. Gemini 3.5 Flash is asked first.
  - The Review page loads the chat and the versions itself, so there are no endpoints for messages and the version list yet. It shows only the latest request, and scenes are named in the text.
  - The yes locks the new version at once. If its video fails or is cancelled, the finished version from before is shown again and the suggestion stays open.
  - A new request cannot wait in line. The one that is running can be cancelled.
  - The numbers on the screen count finished versions only. Every finished version is kept for now.
- **Length of a storyboard.** Gemini is asked for the right number of words. If the result still misses by more than 10%, the screen says so. The app does not ask Gemini again for that, because the free plan allows few requests.
- **Added endpoints.** Account settings, message history, version list, editable copy, service check, freeing storage and resolving an unclear post.

## Open points

- **Instagram’s AI label and link.** Both are in Meta’s documentation, but they are only proven by the first test post in build step 6.
- **Template details.** The exact `props` of each visual are defined in build step 1, together with the parts library.

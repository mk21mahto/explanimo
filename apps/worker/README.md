# Worker

Makes the finished video of an approved storyboard: voice, timing, picture, sound, and a check of the result.

`npm run voice:setup` installs the free Kokoro voice once, in `data/voice`. It downloads about 420 MB and needs Python 3.10 to 3.14. Google Chrome must be installed too, because it draws the pictures.

The app starts `src/main.ts` with the number of a job, as a separate program. It goes on when the app is stopped, and writes what happens to `data/worker.log`. Only one video is made at a time.

| File | What it does |
| --- | --- |
| `src/make-video.ts` | Runs the steps, saves the progress, and stops when the job was cancelled |
| `src/voice.ts`, `python/voice.py` | Speak each scene and say when each word is heard. A scene that was spoken before is not spoken again |
| `src/spoken.ts` | Turns written amounts into words that can be spoken |
| `src/render.ts`, `src/sound.ts` | Make the MP4 and check its length, size, sound and picture |

Trigger.dev is planned for later. Then a task calls `runVideoJob` instead.

# Explanimo

Turns an idea into a narrated, animated explainer video. [PROGRESS.md](PROGRESS.md) shows what is done and what comes next, and [docs](docs/README.md) holds the requirements and the design.

| Command | What it does |
| --- | --- |
| `npm install` | Installs everything (Node 24 or newer) |
| `npm run dev` | Starts the app at http://localhost:3000. Every screen is listed at http://localhost:3000/screens. A phone on the same Wi-Fi can open the "Network" address that the command prints |
| `npm run voice:setup` | Installs the free voice once, about 420 MB. Videos need it |
| `npm run check:keys` | Shows which keys are filled in, never their values |
| `npm run account -- reset-password <email>` | Sets a new password when it is forgotten, and signs the account out everywhere |
| `npm run account -- disable <email>` | Switches an account off and signs it out everywhere. `enable` switches it on again |
| `npm test` | Runs the tests. The sign-in tests use a temporary database on the MongoDB from `.env.local`, and are skipped without it |
| `npm run typecheck` | Checks the types |
| `npm run build` | Builds the app for release |

Keys go in `.env.local`, in this folder. Copy `.env.local.example` to start. Git ignores `.env.local`.

```
apps/web          Next.js: screens and API routes
apps/worker       Makes the videos: the Kokoro voice, the picture and the checks
data              Finished videos, sounds and the voice model. Not in git
packages/motion   Remotion scenes, parts library, captions
packages/shared   Shared definitions, database and file access
packages/services One file each for Gemini and Instagram
docs              Requirements, system design, API and database design
tests             Full-flow browser tests
```

Work goes to the `dev` branch first and is then merged into `main`. The rules are in [CLAUDE.md](CLAUDE.md).

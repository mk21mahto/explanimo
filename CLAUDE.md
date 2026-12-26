# Working on Explanimo

- **Order for every feature or change.** Do not skip a step or change the order:
  1. Build it, run the tests, and leave the changes uncommitted on `dev`.
  2. Code review of all uncommitted changes.
  3. Complete manual test of every flow the change touches, in the running app.
  4. Fix what was found, then repeat steps 2 and 3 for the fixes.
  5. When everything is fine, update [PROGRESS.md](PROGRESS.md).
  6. Commit and push to `dev`, then merge into `main` as described below.
- **Branches.** Never commit straight to `main`. Commit to `dev`, push `dev`, then merge `dev` into `main` and push `main`:

  ```bash
  git switch dev
  git push origin dev
  git switch main && git merge --ff-only dev && git push origin main && git switch dev
  ```

- **Commit messages.** The first line says what was done, in plain words. The lines below list the main changes. One commit covers one piece of work.
- **Progress report.** Update [PROGRESS.md](PROGRESS.md) for every change, after review and testing and before the commit.
- **Gemini requests.** The free plan allows few requests a day, and failed ones seem to count too. Build and test with saved or made-up answers. Use real requests only for one short final check, at most 5 for each feature. If a model is overloaded, try it once more, then use the next model or stop.
- **Public repository.** Never commit keys, email addresses, or other personal details. Keys belong only in `.env.local`, which git ignores.
- **Design.** Follow the documents in [docs](docs/README.md). If the code has to differ from them, update the document too.

# Working on Explanimo

- **Branches.** Never commit straight to `main`. Commit to `dev`, push `dev`, check it, then merge `dev` into `main` and push `main`:

  ```bash
  git switch dev
  git push origin dev
  git switch main && git merge --ff-only dev && git push origin main && git switch dev
  ```

- **Commit messages.** The first line says what was done, in plain words. The lines below list the main changes. One commit covers one piece of work.
- **Progress report.** Update [PROGRESS.md](PROGRESS.md) in every step, before merging into `main`.
- **Public repository.** Never commit keys, email addresses, or other personal details. Keys belong only in `.env.local`, which git ignores.
- **Design.** Follow the documents in [docs](docs/README.md). If the code has to differ from them, update the document too.

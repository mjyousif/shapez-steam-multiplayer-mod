---
name: open-pr
description: >-
  Use when committing, pushing, opening or updating a pull request for this project, or
  resolving merge conflicts. Covers branch naming, Conventional Commits, the PowerShell
  --body-file rule, PR body format, and CI checks.
---

# Open a PR

Default branch is `master`. CI runs `Build & Test (Windows)` (`.github/workflows/ci.yml`): syntax check, unit tests, E2E simulation, C# installer build, package checksum verification, and installer CLI smoke test.

## 1. Before pushing

1. Run the `verify-change` skill (including `npm test` and docs freshness).
2. Sync with latest `master`:
   ```powershell
   git fetch origin
   git merge origin/master
   ```
3. Branch naming: `feat/<topic>`, `fix/<topic>`, `docs/<topic>`, `refactor/<topic>`, `chore/<topic>`.
4. Commit and PR titles use Conventional Commits, e.g. `fix(sync): suppress spurious deletion during blueprint placement`.
5. Before pushing to an existing branch or editing a PR, verify the PR is still open:
   ```powershell
   gh pr list --head <branch> --state all --json number,state
   ```
   If already `MERGED` or `CLOSED`, cut a fresh branch from `origin/master`.

## 2. PR description (write to a file, never inline)

PowerShell corrupts backticks and `$vars` inside inline `--body` strings. Always write the body to a scratch file, pass `--body-file`, and delete it immediately:

```powershell
gh pr create --base master --title "<conventional title>" --body-file .pr_body.md
Remove-Item .pr_body.md
```

Use `gh pr edit <n> --body-file .pr_body.md` when updating. Never commit `.pr_body.md`.

Recommended body structure:
- **Summary**: 1–2 sentences on the problem and player/developer-visible effect.
- **What changed**: concise bullet list or Before / Now table for behavior/protocol fixes.
- **Why this approach**: the invariant it protects, referencing `docs/` or `AGENTS.md` §3.
- **Verification**: exact commands run (`npm test`, `npm run build-dist`, targeted `node --test`, manual `npm run launch-client` if applicable). Note anything skipped.
- **Docs updated**: list of updated `docs/` / `.agents/skills/` files, or "none needed".
- `Closes #<issue>` when applicable.

## 3. Stacked PRs & conflicts

- Prefer branching directly from `origin/master`. Only stack when truly dependent, and note `Merge after #<n>` at the top of the PR body.
- After a parent PR merges, run `git fetch origin; git merge origin/master`, resolve conflicts cleanly without re-applying parent changes, and re-run `npm test`.

## 4. Don't

- Push directly to `master` without explicit user instruction.
- Commit generated outputs (`dist/`, `bin/`, `*.node`, `.pr_body.md`, `.claude/skills`).
- Leave documentation out of a PR that changes protocols, hooks, HUD, Steam features, scripts, or installer flags.
- Bundle unrelated changes into a single PR.

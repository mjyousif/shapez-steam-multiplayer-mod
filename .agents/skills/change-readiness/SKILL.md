---
name: change-readiness
description: >-
  Use before writing code when starting a GitHub issue, a bug report, a new feature or
  enhancement, an architecture/refactor choice, or any request whose end state is not yet
  pinned down. Clear bugs take a short path (reproduce, failing test, fix) with no questions.
  Skip for small, self-contained edits where the end state is already obvious.
  Turns vague asks ("improve sync", "make HUD better") into a concrete end state and
  acceptance criteria through a short, recommendation-led conversation.
---

# Is this change ready to implement?

The goal is a **definite end state**: someone could implement it and a reviewer could say "yes, that's what was asked". Get there with as few questions as possible. Every question you ask carries your recommendation, grounded in how the code works today.

- **Stop at the spec (section 5)** whenever the user asked to triage, spec, or evaluate a change, or whenever any row in section 3 is **open**. Building it is then a separate step once the user confirms.
- **Skip the ceremony** when the user asked you to implement a small, self-contained change or a clear bug and every applicable row in section 3 is already **stated** or safely **inferred**: note any non-obvious assumptions briefly and proceed. For a bug, skipping the questions never skips the repro (section 2, **Bug**).

## 1. Read the request and the code it touches

```powershell
git fetch origin
```

- Find the code and docs involved (`docs/technical-design/`, `docs/features/`, `AGENTS.md` §3, and the `src/bridge/` or `src/multiplayer/` modules implied) **before** forming questions. A question the code answers is one you answer yourself.
- **If starting from a GitHub issue**, read the issue and its comments first:
  ```powershell
  gh issue view <n> --json number,title,body,labels,comments,author --jq '{title,body,labels:[.labels[].name],author:.author.login,comments:[.comments[]|{a:.author.login,b:.body}]}'
  ```
- Check it is not already done or duplicated: `gh issue list --search "<keywords>" --state all`, `git log origin/master --oneline -S "<key term>"`.

## 2. Classify it

| Kind | Usually ready when |
| :--- | :--- |
| **Bug** (`bug`) | You can state observed vs expected behavior and locate where it originates. Reproduce it locally with a failing `node --test` unit test (or mutation twin for sync bugs) before fixing, and record the invariant in `docs/`. |
| **Polish** (`polish`) | The HUD/UI element and desired look/behavior are named. Without a reference, propose one matching existing scaled UI in `src/multiplayer/ui/styles.js`. |
| **Enhancement** (`enhancement`) | Every applicable row in section 3 is stated or safely inferred. |
| **Architecture / refactor** (`architecture`) | One option is chosen and the first PR's scope is fixed. Use the *internal* rows in section 3. |
| **Question / investigation** (`question`) | Answer from the code citing files and lines. If it uncovers an undecided gap, say so and switch to section 3. |

## 3. Readiness checklist

Mark each applicable row **stated**, **inferred** (say what you assume), or **open** (a real product decision). Skip rows that do not apply.

| Dimension | What a ready change pins down |
| :--- | :--- |
| End state | What the Host and/or Client player sees or can do afterwards in 1–2 sentences. "Improve X" is not an end state. |
| Process & scope | Electron Main (`src/bridge/`), Chromium Renderer (`src/multiplayer/`), Native P2P (`scripts/build-native-p2p.js`), or C# Installer (`src/installer/Program.cs`). |
| Authority & sync | Host-only, Client-only, or bidirectional? Does it add/alter a packet type, GameLogic hook, hub state, or region checksum (`sync-and-protocol`)? |
| Transport | Works over both Native Steam P2P (`ISteamNetworking`, Ch 0 reliable / Ch 1 unreliable) and 4-byte BE TCP? Offline/LAN fallback unaffected? |
| Save safety | Confirms singleplayer saves (`currentRoot.savegame`) are never overwritten and co-op stays isolated in `activeCoopSavegame`. |
| UI & scaling | Respects dynamic `--ui-scale`, scoped `.styledButton` rules, `draggable.js` camera event isolation, and HTML escaping (`ui-and-hud`). |
| Edge cases | Multi-instance local testing (`npm run launch-client`), packet loss/jitter, resync reload, late-joining clients, wires vs regular layer. |
| Done when | Observable acceptance criteria and the exact `tests/*.test.js` or `verify-mod.js` check that proves it. |
| *Internal*: worth it | The problem it solves with evidence from history, against maintenance cost. "Not worth it" is a valid outcome. |
| *Internal*: migration | Files touched, whether one PR or slices, and how existing behavior is preserved. |

## 4. Close open rows with the user

- **Lead with a recommendation** grounded in the codebase, with 1–2 real alternatives.
- **Ask at most four questions per round**, recommended option first.
- **Measure, don't estimate** when options differ in size (`git diff --numstat`, line counts).
- **Ask about outcomes, not implementation.** Shrink vague asks into a concrete, shippable first slice and defer the rest to follow-up issues.
- **Push back** if a request breaks an invariant in `AGENTS.md` §3 (e.g. Node core in renderer, Steam chat spam, overwriting singleplayer saves, skipping `isApplyingRemote`).

## 5. Write the spec

```markdown
**<title or #n title>** — <Ready | Ready with assumptions | Needs decisions>

**End state**: <one or two sentences>

**Decisions**
- <dimension>: <choice> (<stated | inferred | decided with you>)

**Acceptance criteria**
- [ ] <observable behavior, Host and/or Client>
- [ ] <automated test / verification check>

**Out of scope** (follow-ups): <items, or "none">

**Likely touch points**: <modules, tests, and docs to update>
```

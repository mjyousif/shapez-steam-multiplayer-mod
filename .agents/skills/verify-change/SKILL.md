---
name: verify-change
description: >-
  Use before declaring any code change done or opening a PR. Runs the right build, syntax,
  unit, E2E, and installer checks for the files touched, then walks the documentation
  freshness, modularity, and version-sync checklist.
---

# Verify a change

Run from the repo root. Check what you touched first (`git diff --stat origin/master`), then run every applicable check. Never skip the docs freshness step.

## 1. Pick the checks

| You touched | Run |
| :--- | :--- |
| Any JS file in `src/`, `scripts/`, `tests/` | `npm test` (runs `pretest` bundle + native addon check, `check:syntax`, all `node --test` unit suites, and `verify-mod.js` E2E simulation) |
| `src/bridge/**` or `src/multiplayer/sync/**` | Targeted suites first while iterating (`node --test tests/framing.test.js tests/network-resilience.test.js tests/hub-sync.test.js tests/world-check.test.js tests/blueprint-sync.test.js tests/savegame-isolation.test.js`), then full `npm test` |
| `src/multiplayer/hud/**`, `src/multiplayer/ui/**`, `src/multiplayer/sync/cursors.js` | `node --test tests/ui-styles.test.js tests/draggable-ui.test.js tests/ghost-preview.test.js tests/join-code.test.js`, then full `npm test` |
| `scripts/build-native-p2p.js` | `npm run build:native` then `npm test` (confirms `bin/steam_p2p_win64.node` builds and exports all required symbols in `verify-mod.js`) |
| `src/installer/Program.cs`, `scripts/install-mod.js`, `scripts/build-dist.js` | `npm run build-dist` then `node --test tests/asar-patcher.test.js tests/dist-package.test.js tests/installer-cli.test.js`, then full `npm test` |
| `package.json` version, `src/multiplayer/constants.js`, `scripts/get-next-version.js` | `node --test tests/version-check.test.js` |
| `AGENTS.md`, `.agents/skills/**`, `scripts/link-skills.js`, `.claude/settings.json`, `docs/**` | `node --test tests/agent-docs.test.js` |

Remember: `npm test` runs `pretest` automatically (`npm run build:bundle` + ensures `bin/steam_p2p_win64.node` exists). If you run `node --test` directly after editing `src/`, run `npm run build` first so `dist/steam_bridge.js` and `dist/steam_multiplayer.js` are up to date.

## 2. Documentation & contract freshness (always)

Walk this checklist against `git diff --stat`:

- **Networking / transports / packet schemas changed**: Update `docs/technical-design/networking-protocol.md` and `README.md`.
- **Process model / IPC / ASAR patching / native addon changed**: Update `docs/technical-design/architecture.md`.
- **GameLogic hooks / action types / hub sync / world check / save isolation changed**: Update `docs/technical-design/synchronization-engine.md`.
- **Steam lobbies / friends / invites / rich presence / offline fallback changed**: Update `docs/features/steam-integration.md`.
- **HUD / draggable UI / cursors / ghost previews / pings / chat changed**: Update `docs/features/coop-hud-and-social.md`.
- **Scripts / test pipeline / installer CLI / troubleshooting changed**: Update `docs/features/testing-and-troubleshooting.md`, `docs/README.md`, and `README.md`.
- **No phantom technologies**: Never leave references to removed or speculative tech (e.g., WebRTC or Steam friend chat relays). Docs must reflect executable reality in `src/`.
- **Doc hygiene**: Keep every touched doc's `## Contents` TOC and relative links up to date. Never hardcode exact test counts in prose.
- **Modularity**: Confirm no touched file grew past 500 lines without extraction (follow `.agents/skills/codebase-modularity/SKILL.md`).
- **Recording new invariants**: Put subsystem invariants in the matching `docs/technical-design/` or `docs/features/` page (and recurring pitfalls in the matching `.agents/skills/<name>/SKILL.md`). Only add to `AGENTS.md` §3 if it applies to every task across the repo.

## 3. Keep tests and skills current

- Every new bug fix gets a regression test in `tests/`. For sync or state-reconciliation bugs, prefer a **mutation twin** test that proves silent desync is caught.
- Every new `tests/*.test.js` file must pass standalone (`node --test tests/<file>.test.js`) and as part of `npm test`.
- If you hit a recurring pitfall not covered by these skills, add a concise bullet to the matching skill or doc in the same PR.

## 4. Report

End your summary with:
- Commands actually run and their pass/fail status (never imply a skipped check passed).
- Which docs were updated (or why none needed updates).
- Any manual dual-window testing (`npm run launch-client`) recommended if runtime Steam/Electron UI behavior changed.

# AGENTS.md — shapez.io Steam Co-op Mod Operational Guide

> **Entry points**: This file is the root guide for all coding agents (Antigravity, Claude Code, Codex). Project skills live only in `.agents/skills/<name>/SKILL.md` (linked to git-ignored `.claude/skills` by `scripts/link-skills.js` via `.claude/settings.json` `SessionStart`). Never create `CLAUDE.md` or copy skills elsewhere. Keep this file **lean** (`tests/agent-docs.test.js` enforces ≤ 12 KB, ≤ 180 lines, ≤ 600 B/line): put subsystem invariants in `docs/` and task checklists in `.agents/skills/`.

---

## 1. Quick Reference Commands

- **Build bundles** (`dist/steam_bridge.js` & `dist/steam_multiplayer.js`): `npm run build`
- **Build native Steam P2P addon** (`bin/steam_p2p_win64.node`, zero MSBuild deps): `npm run build:native`
- **Full verification pipeline** (pretest bundle + native check -> syntax -> unit -> E2E): `npm test`
  - Individual stages: `npm run check:syntax` · `npm run test:unit` (`node --test`) · `npm run test:e2e` (`scripts/verify-mod.js`)
  - Single unit suite: `node --test tests/<suite>.test.js` (run `npm run build` first if `src/` changed)
- **Installer & distribution package** (C# .NET Framework 4.8 via `csc.exe`):
  - `npm run build-dist` (alias `npm run package`), then `node --test tests/dist-package.test.js tests/installer-cli.test.js`
- **Local game installation & dual-window testing**:
  - `npm run install-mod` · `npm run uninstall-mod` · `npm run backup-saves` · `npm run launch-client`
- **Version bump** (syncs `package.json`, `constants.js`, `Program.cs`): `node scripts/get-next-version.js --apply`
- **Link project skills for Claude Code**: `node scripts/link-skills.js`

---

## 2. Architecture & Process Boundaries

Electron dual-process mod for shapez.io (v1.5.7) with a zero-dependency bundler (`scripts/build-bundle.js`), standalone PE64 native Steamworks P2P addon (`scripts/build-native-p2p.js`), and C# WinForms installer (`src/installer/Program.cs`). Full topology in [docs/technical-design/architecture.md](docs/technical-design/architecture.md).

- **Electron Main Process (`src/bridge/` -> `dist/steam_bridge.js`)**: Node.js runtime owning TCP framing (`tcp_transport.js`), native C++ addons (`steam_client.js`, `native_p2p.js`), zlib Steam Lobby metadata signaling (`lobby_channel.js`), rotating logs (`logger.js`), and `ipcMain.handle` dispatch (`ipc_handlers.js`), wired by thin orchestrator `index.js`.
- **Preload Context Bridge (patched `preload.js`)**: Exposes `window.ipcRenderer` with listener cleanup (`on` returns unsubscribe).
- **Chromium Renderer Process (`src/multiplayer/` -> `dist/steam_multiplayer.js`)**: Intercepts `shapez.GameLogic` via `shapez.ModInterface` (`sync/game_hooks.js`), applies remote actions (`sync/actions.js`), reconciles Hub progression (`sync/hub_sync.js`), runs spatial FNV-1a drift checks (`sync/world_check.js`), streams 48 KB world dumps (`sync/world_dump.js`), and renders the draggable HUD, modals, cursors, and ghost previews (`hud/`, `ui/`, `sync/cursors.js`).
- **Standalone Installer (`src/installer/Program.cs`) & Patcher (`scripts/install-mod.js`)**: Binary in-place `app.asar` header patcher preserving `unpacked: true` flags and `app.asar.vanilla.bak` for clean rollback.

---

## 3. Universal Non-Negotiable Invariants

These apply everywhere; subsystem invariants live in `docs/` and `.agents/skills/`:

1. **Strict process separation**: Never `require()` Node.js core modules (`net`, `fs`, `child_process`, `os`) inside `src/multiplayer/`. All network, filesystem, and Steam I/O routes through `window.ipcRenderer`.
2. **Dual transport & zero Steam chat spam**: Primary transport is native Steamworks P2P (`ISteamNetworking`: Ch 0 reliable for state/actions, Ch 1 unreliable for cursors); secondary is 4-byte BE length-prefixed TCP. Never use `greenworks.sendFriendMessage` or Steam friend chat for signaling—use Steam Lobbies (`setLobbyData` / `requestLobbyData`) and Rich Presence only.
3. **Save game isolation**: Never overwrite `currentRoot.savegame` when a Client joins or resyncs. Always isolate co-op state in `this.activeCoopSavegame` via `app.savegameMgr.createNewSavegame()`.
4. **Reentrancy & echo prevention**: Every remote action in `applyRemoteAction()` runs inside `try { isApplyingRemote = true; ... } finally { isApplyingRemote = false; }`. `isInsidePlaceBuilding` guards against spurious `ACT_DELETE` packets during building or blueprint replacement.
5. **Host-authoritative progression**: Host owns canonical Hub level, stored shapes, and upgrade tiers (`hub_sync.js`); Clients reconcile optimistic predictions against Host snapshots.
6. **Version synchronization**: `package.json`, `src/multiplayer/constants.js` (`METADATA.version`), and `src/installer/Program.cs` (`GetEmbeddedModVersion`) stay strictly synchronized (`tests/version-check.test.js`).
7. **Modularity & ratchet rule**: Target 150–350 lines/file; 500-line ceiling for new files. Never append new monolithic blocks to legacy large files—extract touched responsibilities (`codebase-modularity`).
8. **Doc freshness & no phantom tech**: Update matching `docs/` pages in the same PR. Never describe removed or speculative architectures (e.g. WebRTC or Steam chat relays); docs must match executable reality in `src/`.

---

## 4. Project Skills

Read the matching `.agents/skills/<name>/SKILL.md` before starting that kind of work (kept in sync with `.agents/skills/` by `tests/agent-docs.test.js`):

| Skill | Use when |
| :--- | :--- |
| `change-readiness` | Starting a GitHub issue, bug fix, feature, refactor, or ambiguous request before coding |
| `verify-change` | Finishing any change: picks build, syntax, unit, E2E, and installer checks and walks the docs checklist |
| `codebase-modularity` | Adding, refactoring, or reviewing code to enforce file size ceilings and process boundaries |
| `open-pr` | Committing, pushing, opening/updating a PR, or resolving merge conflicts |
| `sync-and-protocol` | Editing `src/bridge/`, `src/multiplayer/sync/`, transports, packets, GameLogic hooks, hub/world sync, or save loading |
| `ui-and-hud` | Editing `src/multiplayer/hud/`, `src/multiplayer/ui/`, `cursors.js`, scaling, draggable UI, ghosts, or HTML escaping |
| `installer-and-release` | Editing `src/installer/Program.cs`, ASAR patching, `build-dist.js`, `build-native-p2p.js`, or version bumping |

---

## 5. Documentation Map

Full index in [docs/README.md](docs/README.md). Every doc under `docs/` has a `## Contents` TOC and documents systems & invariants, not fragile line-by-line inventories.

| Area you are touching | Read first |
| :--- | :--- |
| Process model, IPC, ASAR patching, native P2P addon | [docs/technical-design/architecture.md](docs/technical-design/architecture.md) |
| TCP framing, Steam P2P, lobby signaling, packet schemas | [docs/technical-design/networking-protocol.md](docs/technical-design/networking-protocol.md) |
| GameLogic hooks, delta actions, Hub sync, world checks, saves | [docs/technical-design/synchronization-engine.md](docs/technical-design/synchronization-engine.md) |
| Steam lobbies, friends list, overlay invites, offline fallback | [docs/features/steam-integration.md](docs/features/steam-integration.md) |
| Draggable HUD, cursors, ghost previews, pings, team chat | [docs/features/coop-hud-and-social.md](docs/features/coop-hud-and-social.md) |
| Dual-window testing, test pipeline, installer CLI, troubleshooting | [docs/features/testing-and-troubleshooting.md](docs/features/testing-and-troubleshooting.md) |

---

## 6. Working Rules & PR Governance

- **Fetch first**: Base branches on `origin/master` (`git fetch origin`). CI runs `Build & Test (Windows)` (`.github/workflows/ci.yml`).
- **Reproduce & test the adversary**: Write a failing `node --test` unit test before fixing a bug. For sync or protocol bugs, include a mutation twin or chaos test proving silent desync is caught.
- **Keep checks and docs current**: Run `npm test` before finishing any task or opening a PR. Never hardcode exact test counts in prose.
- **Where to record new invariants**: Put subsystem invariants in `docs/technical-design/` or `docs/features/` (and recurring agent pitfalls in `.agents/skills/<name>/SKILL.md`). Only add to `AGENTS.md` §3 if it applies to every task across the repo.
- **PowerShell `gh` rule (NEVER inline `--body`)**: PowerShell corrupts backticks and `$vars`. Always write PR/issue bodies to `.pr_body.md`, pass `--body-file .pr_body.md`, and delete the file immediately.
- **Never commit generated output**: `dist/`, `bin/`, `*.node`, `.claude/skills`, `.pr_body.md`.

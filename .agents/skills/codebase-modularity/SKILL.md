---
name: codebase-modularity
description: >-
  Use when adding, refactoring, or reviewing code in this codebase. Guides modular
  architecture, file size ceilings, single-responsibility extraction, process boundary
  hygiene, and monolith prevention across src/bridge/, src/multiplayer/, scripts/, and tests/.
---

# Codebase Modularity & Monolith Prevention Guide

This repository enforces strict modularity and process separation to prevent files from growing into unmaintainable monoliths.

## 1. File Size Guardrails & Ratchet Rule

- **Target Size**: 150 – 350 lines per file for most runtime modules, scripts, and test suites.
- **Hard Ceiling**: **500 lines**.
  - Any new file exceeding 500 lines must be decomposed before merging.
  - Pure declarative data/CSS templates are explicit exceptions only when they contain zero tangled logic.
- **Ratchet Rule for Existing Large Files**:
  - Several legacy files currently exceed 500 lines (`src/installer/Program.cs`, `src/multiplayer/mod.js`, `scripts/build-native-p2p.js`, `src/multiplayer/ui/styles.js`, `src/multiplayer/ui/dialogs.js`, `scripts/verify-mod.js`, `src/bridge/ipc_handlers.js`, `src/bridge/tcp_transport.js`, `src/multiplayer/sync/cursors.js`).
  - Do **not** append new monolithic feature blocks to these files. When modifying them, extract touched responsibilities into cohesive sibling modules so the large file shrinks or stays flat.

## 2. Process & Directory Boundaries

The zero-dependency bundler (`scripts/build-bundle.js`) assembles two isolated distribution bundles from `src/`:

### Electron Main Process (`src/bridge/` -> `dist/steam_bridge.js`)
- `index.js`: Thin orchestrator wiring submodules together (keep < 150 lines).
- `steam_client.js`: Greenworks initialization, profile, friends, lobbies, rich presence.
- `native_p2p.js`: `bin/steam_p2p_win64.node` loader and `ISteamNetworking` packet polling.
- `tcp_transport.js`: 4-byte BE framing, `net.Server` auto-increment, client sockets.
- `lobby_channel.js`: Deflated zlib Steam Lobby metadata signaling channel.
- `ipc_handlers.js`: `ipcMain.handle` endpoints bridging Renderer requests to transports/Steam.
- `logger.js`: Rotating disk log and in-memory diagnostic ring buffer.

### Chromium Renderer Process (`src/multiplayer/` -> `dist/steam_multiplayer.js`)
- **Hard Boundary**: Never `require()` Node.js core modules (`net`, `fs`, `child_process`, `os`) in `src/multiplayer/`. All OS, filesystem, Steam, and socket calls must go through `window.ipcRenderer`.
- `mod.js`: Lifecycle coordinator (`SteamMultiplayerMod`); delegate domain logic to `sync/`, `hud/`, and `ui/`.
- `sync/`: Focused synchronization engines (`game_hooks.js`, `actions.js`, `hub_sync.js`, `world_check.js`, `world_dump.js`, `cursors.js`).
- `hud/`: In-game HUD components (`hud_multiplayer.js`).
- `ui/`: Dialogs (`dialogs.js`), draggable interaction layer (`draggable.js`), and scaled styles (`styles.js`).
- `constants.js` & `join_code.js`: Pure constants, join code encoding/decoding, and HTML escaping.

### Standalone Installer (`src/installer/Program.cs`)
- Compiled via `csc.exe` (.NET Framework 4.8) in `scripts/build-dist.js`. Keep CLI flags, ASAR patching, and WinForms UI helpers cleanly separated inside `Program.cs` (or split into partial `.cs` files passed to `csc.exe` when extracting major sections).

## 3. Test Suite Partitioning

- Keep test suites focused on one subsystem (`tests/<topic>.test.js`, targeting 150–400 lines).
- Each test file must pass standalone via `node --test tests/<topic>.test.js` without relying on state from another test file.
- Avoid duplicating complex mock fixtures across unrelated test files; extract shared helpers if 3+ suites need the same mock harness.

## 4. Pre-Merge Modularity Checklist

1. Run `git diff --stat origin/master` to inspect changed files and line deltas.
2. Confirm no new file exceeds 500 lines and no legacy large file grew a new monolithic section.
3. Confirm `npm run build` cleanly bundles `src/bridge/` and `src/multiplayer/` with zero missing module references in `scripts/build-bundle.js`.
4. Confirm zero Node.js core `require()` calls entered `src/multiplayer/`.

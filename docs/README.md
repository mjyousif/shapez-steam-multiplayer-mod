# shapez.io Co-op Multiplayer Mod — Documentation Hub

Technical design specifications, feature guides, and operational documentation for the **shapez.io Steam Co-op Multiplayer Mod**.

## Contents

- [Where to Start](#where-to-start)
- [1. Technical Design Documents](#1-technical-design-documents)
- [2. Feature & Operational Guides](#2-feature--operational-guides)
- [3. Contributor & Agent Orchestration](#3-contributor--agent-orchestration)
- [Repository Layout](#repository-layout)

---

## Where to Start

```mermaid
flowchart TD
    Start{"What are you doing?"} -->|"Running tests or installing locally"| Test["features/testing-and-troubleshooting.md"]
    Start -->|"Changing Electron IPC, ASAR patching, or native P2P"| Arch["technical-design/architecture.md"]
    Start -->|"Changing TCP framing, Steam P2P, or packet schemas"| Net["technical-design/networking-protocol.md"]
    Start -->|"Changing GameLogic hooks, hub sync, or drift repair"| Sync["technical-design/synchronization-engine.md"]
    Start -->|"Changing Steam lobbies, friends, or invites"| Steam["features/steam-integration.md"]
    Start -->|"Changing HUD, draggable UI, cursors, or ghost previews"| Hud["features/coop-hud-and-social.md"]
    Start -->|"Starting a task or opening a PR"| Agent["../AGENTS.md → .agents/skills/"]
```

---

## 1. Technical Design Documents

Deep-dives into the mod's architecture, underlying protocols, and game engine hooks:

- [**Architecture & Process Model**](technical-design/architecture.md)
  - Electron dual-process architecture (Main vs. Renderer) and Preload Context Bridge (`preload.js`).
  - Safe in-place ASAR binary archive patching and `unpacked: true` preservation.
  - Native C++ modules: Greenworks and Native Steam P2P Addon (`steam_p2p_win64.node`).
  - Zero-dependency modular bundling pipeline (`scripts/build-bundle.js`).
- [**Networking Protocol & Transports**](technical-design/networking-protocol.md)
  - Dual-transport layer: Direct TCP Sockets (4-byte Big-Endian framing) and Native Steamworks P2P (`ISteamNetworking`).
  - Steam Lobby Data signaling with zero Steam chat spam.
  - Bidirectional 48 KB chunked transfers (`WELCOME_WORLD` and region repair).
  - Network packet schema reference and session join codes.
- [**Synchronization Engine**](technical-design/synchronization-engine.md)
  - `shapez.ModInterface` method interception and delta action catalog (`ACT_PLACE`, `ACT_DELETE`, `ACT_SIGNAL`, `ACT_BLUEPRINT`, etc.).
  - Recursion & echo-loop prevention (`isApplyingRemote`, `isInsidePlaceBuilding`).
  - Host-authoritative hub goals, optimistic upgrade prediction, and multiplier recalculation.
  - Background FNV-1a spatial region checksums and targeted auto-repair.
  - Client savegame isolation (`activeCoopSavegame`) and in-game resync reload protocol.

---

## 2. Feature & Operational Guides

Guides detailing in-game features, Steamworks integration, and development tooling:

- [**Steamworks Integration**](features/steam-integration.md): Steam Lobby lifecycle, live Friends detection, native Steam Overlay invites (`Shift+Tab`), Rich Presence, and offline/LAN fallback mode.
- [**Co-op HUD & Social Features**](features/coop-hud-and-social.md): Draggable in-game HUD and modals, live cursors and multi-instance disambiguation, rotated ghost building previews, off-screen arrows, radar pings (`P`), and team chat.
- [**Testing, Tooling & Troubleshooting**](features/testing-and-troubleshooting.md): Single-PC dual-window testing (`npm run launch-client`), tiered automated test pipeline (`npm test`), standalone installer CLI switches, savegame backups, and troubleshooting.

---

## 3. Contributor & Agent Orchestration

- [**Agent & Contributor Operational Guide (`AGENTS.md`)**](../AGENTS.md): Quick-reference commands, process boundaries, universal invariants, project skills table, and PR governance.
- **Project Skills (`.agents/skills/`)**: On-demand task checklists (`change-readiness`, `verify-change`, `codebase-modularity`, `open-pr`, `sync-and-protocol`, `ui-and-hud`, `installer-and-release`), linked automatically to `.claude/skills` via `scripts/link-skills.js`.

---

## Repository Layout

```text
shapez-steam-multiplayer-mod/
├── AGENTS.md                   # Lean root guide for all coding agents & contributors
├── .agents/skills/             # Single source of truth for project skills
├── .claude/settings.json       # SessionStart hook linking .claude/skills -> .agents/skills
├── docs/
│   ├── README.md               # Documentation hub & routing flowchart (this file)
│   ├── technical-design/       # Architecture, networking protocol, and sync engine specs
│   └── features/               # Steam integration, HUD/social, and testing/tooling guides
├── src/
│   ├── bridge/                 # Electron Main Process modules (Node.js runtime)
│   ├── multiplayer/            # Chromium Renderer Process modules (hud/, sync/, ui/)
│   └── installer/              # C# WinForms standalone installer (Program.cs)
├── scripts/                    # Build, native P2P assembler, ASAR patcher, E2E & skill linking
├── tests/                      # Native Node.js unit & guard test suites (node --test)
├── bin/                        # Generated native P2P addon (git-ignored)
└── dist/                       # Generated bundles & Windows installer (git-ignored)
```

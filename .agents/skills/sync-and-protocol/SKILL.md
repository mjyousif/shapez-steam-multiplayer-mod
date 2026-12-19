---
name: sync-and-protocol
description: >-
  Use when modifying networking transports, packet schemas, IPC channels, GameLogic hooks,
  delta actions, hub progression sync, world checksums/self-healing, blueprint sync, or
  savegame loading across src/bridge/ and src/multiplayer/sync/.
---

# Sync, Transport & Protocol Checklist

Read the matching design doc before editing: `docs/technical-design/networking-protocol.md`, `docs/technical-design/synchronization-engine.md`, or `docs/technical-design/architecture.md`.

## 1. Process & Transport Invariants

- **Renderer isolation**: Never `require()` Node.js core modules (`net`, `fs`, `child_process`, `os`) inside `src/multiplayer/`. Route all socket, P2P, and Steam calls through `window.ipcRenderer` to `src/bridge/ipc_handlers.js`.
- **Dual transport parity**: Every session message must work over both:
  - **Native Steamworks P2P** (`ISteamNetworking` via `src/bridge/native_p2p.js`): Channel 0 (`k_EP2PSendReliable = 2`) for world dumps, gameplay actions, hub sync, chat, and pings; Channel 1 (`k_EP2PSendUnreliable = 0`) for high-frequency cursor/ghost updates.
  - **Direct TCP** (`src/bridge/tcp_transport.js`): 4-byte Big-Endian length-prefixed JSON framing (`createFrameBuffer` / `attachFrameParser`), with port auto-increment on `EADDRINUSE` and oversized frame guards.
- **Zero Steam chat spam**: Never call `greenworks.sendFriendMessage` or touch Steam friend chat. Session discovery and signaling use Steam Lobbies (`setLobbyData` / `requestLobbyData`, `src/bridge/lobby_channel.js`) and Rich Presence only.
- **Chunked payloads**: Large transfers (`WELCOME_WORLD` and region repair data) use 48 KB chunked slicing; never assume a single packet fits arbitrary factory sizes.

## 2. Synchronization & Echo Prevention Invariants

- **Reentrancy guard (`isApplyingRemote`)**: Every remote action in `src/multiplayer/sync/actions.js` (`applyRemoteAction`) must execute inside a `try { isApplyingRemote = true; ... } finally { isApplyingRemote = false; }` block so applying remote state never echoes back onto the network.
- **Replacement deletion guard (`isInsidePlaceBuilding`)**: Placing a building or blueprint over an existing entity triggers internal deletions; guard `tryDeleteBuilding` with `!self.isInsidePlaceBuilding` so replacement does not emit spurious `ACT_DELETE` packets.
- **Bulk blueprint safety**: Apply remote `ACT_BLUEPRINT` batches inside `performBulkOperation` + `performImmutableOperation`, preserving `ConstantSignal` and `Lever` component states, with Host deducting shape cost and broadcasting authoritative Hub sync.
- **Host-authoritative Hub progression (`src/multiplayer/sync/hub_sync.js`)**: Host owns canonical level, stored shapes, and upgrade tiers. Clients may predict locally, but Host snapshots always win, roll back forged/stale mutations, and call `recomputeUpgradeImprovements`.
- **World checksums & self-healing (`src/multiplayer/sync/world_check.js`)**: 16x16 spatial regions hashed with deterministic FNV-1a. Respect action grace periods before flagging drift; attempt targeted region repair before escalating to full resync.
- **Savegame isolation (`src/multiplayer/sync/world_dump.js`)**: Never overwrite `currentRoot.savegame` when a Client joins or resyncs. Always isolate co-op state in `this.activeCoopSavegame` via `app.savegameMgr.createNewSavegame()`.

## 3. Verification

1. Run `npm run build` so `dist/steam_bridge.js` and `dist/steam_multiplayer.js` reflect edits.
2. Run targeted suites:
   ```powershell
   node --test tests/framing.test.js tests/network-resilience.test.js tests/hub-sync.test.js tests/world-check.test.js tests/blueprint-sync.test.js tests/savegame-isolation.test.js
   ```
3. For sync/authority fixes, add or extend a **mutation twin** or **chaos** test proving silent desync or out-of-order/jittered delivery is caught.
4. Run full `npm test` (including `scripts/verify-mod.js` E2E Host <-> Client simulation) and update `docs/technical-design/networking-protocol.md` or `synchronization-engine.md`.

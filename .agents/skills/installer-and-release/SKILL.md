---
name: installer-and-release
description: >-
  Use when modifying the C# Windows installer (src/installer/Program.cs), ASAR binary
  patcher (scripts/install-mod.js), distribution packager (scripts/build-dist.js),
  native PE64 P2P assembler (scripts/build-native-p2p.js), or version bumping scripts.
---

# Installer, ASAR Patching & Release Checklist

Read `docs/technical-design/architecture.md` (ASAR Patching & Native Addon sections) and `docs/features/testing-and-troubleshooting.md` before editing.

## 1. Binary ASAR Patching Invariants (`scripts/install-mod.js`, `src/installer/Program.cs`)

- **Preserve `unpacked: true`**: Never naively unpack and repack `app.asar` in a way that drops `unpacked: true` flags for `app.asar.unpacked/` binaries (especially `greenworks-win64.node`).
- **Idempotency & rollback**: `patchIndexJs`, `patchPreloadJs`, and `patchSteamJs` must be idempotent (repeat runs produce identical output), avoid Temporal Dead Zone (TDZ) issues (declare `roamingFolder` before use), and preserve `app.asar.vanilla.bak` for 100% vanilla restoration via `uninstall-mod` / `--uninstall`.
- **Multi-instance isolation**: Patched `index.js` must relocate `userData` and saves when `--multi-instance --instance-id=<N>` is passed and bypass `app.requestSingleInstanceLock()`.
- **Preload listener cleanup**: Patched `preload.js` must wrap `ipcRenderer.on` to return an unsubscribe function to prevent listener leaks across reloads.

## 2. Native P2P Addon (`scripts/build-native-p2p.js`)

- Generated programmatically with zero external MSBuild/Visual Studio dependencies into `bin/steam_p2p_win64.node` (git-ignored, generated on demand by `pretest` / `prepackage`).
- Must export all required symbols verified by `scripts/verify-mod.js` (`init`, `sendP2PPacket`, `readP2PPacket`, `acceptP2PSession`, `requestFriendRichPresence`, `requestLobbyData`).

## 3. Version Synchronization

Automated releases (`.github/workflows/release.yml`) run `node scripts/get-next-version.js --apply`. When bumping versions manually, keep all three sources strictly synchronized (`tests/version-check.test.js` enforces this):

1. `package.json` (`version`)
2. `src/multiplayer/constants.js` (`METADATA.version`)
3. `src/installer/Program.cs` (`GetEmbeddedModVersion` fallback return)

## 4. Verification

1. For native P2P changes: `npm run build:native` then `npm test`.
2. For installer, ASAR, or packaging changes:
   ```powershell
   npm run build-dist
   node --test tests/asar-patcher.test.js tests/dist-package.test.js tests/installer-cli.test.js tests/version-check.test.js
   npm test
   ```
3. Update `docs/technical-design/architecture.md` and `docs/features/testing-and-troubleshooting.md` if CLI flags, patch targets, or packaging artifacts changed.

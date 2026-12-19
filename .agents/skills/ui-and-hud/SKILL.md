---
name: ui-and-hud
description: >-
  Use when modifying the in-game Multiplayer HUD, Steam dialogs, draggable panels/modals,
  scaled CSS styles, remote cursors, ghost building previews, or radar pings under
  src/multiplayer/hud/, src/multiplayer/ui/, and src/multiplayer/sync/cursors.js.
---

# UI, HUD & Canvas Overlay Checklist

Read `docs/features/coop-hud-and-social.md` before editing.

## 1. Scaling & CSS Invariants (`src/multiplayer/ui/styles.js`)

- **Dynamic `--ui-scale`**: Scale all pixel dimensions through the `D(px)` helper (`calc(<px>px * var(--ui-scale, 1))`) so modals and HUD stay proportional across 720p, 1080p, and 4K displays.
- **Scope shapez global overrides**: Normalize `.styledButton` only inside `.mpModalCard` and multiplayer overlay containers — never leak global CSS changes into vanilla shapez.io menus.
- **Overflow & flex discipline**: Modal cards use flex column layout with a fixed header and scrollable friends list; friends header wraps cleanly and truncates long Steam usernames; join code input and Connect button share matching scaled heights.
- **Style injection**: Register styles through `injectStyles` (`modInterface.registerCss` when available).

## 2. Draggable UI & Camera Isolation (`src/multiplayer/ui/draggable.js`)

- **Event isolation**: Enforce `stopPropagation()` on mouse/pointer/wheel events over the HUD and modals so dragging or clicking UI controls never pans the game camera or interacts with factory buildings underneath.
- **Interactive control exclusion**: Clicking buttons, inputs, links, or scrollbars inside a draggable container must not initiate a drag (`isInteractive` guard).
- **Viewport clamping & dynamic `max-height`**: Clamp dragged coordinates inside viewport bounds on drag and window resize, adjusting `max-height` so panels never clip off-screen.
- **Resync persistence**: Preserve dragged HUD coordinates across in-game world resyncs and save reloads.

## 3. Canvas Overlays & Security (`cursors.js`, `dialogs.js`, `join_code.js`)

- **Ghost building previews**: Compute rotated tile-space bounding boxes matching `shapez.StaticMapEntityComponent.getTileSpaceBounds()`, pivoting around origin tile `(tileX * 32 + 16, tileY * 32 + 16)`. Use native `getBlueprintSprite()` / `drawCached` and respect active layer (`regular` vs `wires`).
- **Multi-instance cursor disambiguation**: Keep instance suffixes distinct when multiple local clients share the same Steam ID (`npm run launch-client`).
- **XSS / HTML escaping**: Always sanitize Steam usernames, chat messages, and join codes through the HTML escaper in `src/multiplayer/join_code.js` before injecting into `innerHTML`.

## 4. Verification

1. Run `npm run build`, then targeted UI suites:
   ```powershell
   node --test tests/ui-styles.test.js tests/draggable-ui.test.js tests/ghost-preview.test.js tests/join-code.test.js
   ```
2. Run full `npm test`.
3. Update `docs/features/coop-hud-and-social.md` if any HUD control, modal flow, or overlay behavior changed.

## Why

The stage grid is blank when a board opens, paints over its own origin axis, spaces lines and dots differently and rebuilds hundreds of nodes on every pan step. Its default look competes with the content and apps cannot restyle it at runtime (#1489, #1490, #1491, #1492).

## What Changes

- Draw the grid with one permanent shape that paints only the visible area (#1490).
- Fix load, resize, origin order, coverage, spacing, hit testing, docs and missing-layer handling (#1489).
- Add the `crosses` type, a dark theme, `setStyle`, `setGridSize`, `toggle`, the `onStageGridChange` event and a `rulers` spacing mode (#1491).
- Quieter default colors, fading finer level, dots without highlighted rows and columns, full resolution while moving (#1492).
- **BREAKING** (minor surface): `initLayer()` of the plugin is removed. It was never called by the SDK.

Not included: snap to grid, fixed spacing, isometric grid, grid in exports.

## Capabilities

### New Capabilities
- `stage-grid`: what the grid plugin draws and how apps control it.

### Modified Capabilities

## Impact

`code/packages/sdk/src/plugins/stage-grid`, `plugins/stage-rulers/ticks.ts`, `managers/export`, grid docs pages and release notes.

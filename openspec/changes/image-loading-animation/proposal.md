# Proposal

## Why

While an image loads, the image node shows a flat grey box, or the stretched thumbnail, and then swaps to the final image at once. A failed image looks the same as one that is still loading. See issue #1369.

## What Changes

- New opt-in image node setting `style.loading`, disabled by default.
- When enabled: a skeleton with a picture glyph and a light sweep while loading, a spinner over the thumbnail while the final image is pending, a 350 ms fade-in, and a broken-picture card when loading finally fails.
- The loading cursor is shown for every state drawn as loading.
- An image with no URL yet (upload in progress) is shown as loading, never as failed.
- An application can draw any of the states itself; the built-in look is the default.
- Effects are visual only and local: not saved, not exported, static under reduced motion.
- Fix: a finished image load no longer forces the `pointer` cursor over the cursor of the active tool. This applies with effects on or off.
- No breaking changes: with the setting unset, drawing, events and state are unchanged.

## Capabilities

### New Capabilities

- `image-node/loading`: what an image node shows while it loads, when it becomes ready and when it fails.

### Modified Capabilities

None. `image-node/flip` requirements do not change.

## Impact

- `code/packages/sdk/src/nodes/image/`: new loading effects module; small hooks in `image.ts` and `lod.ts`; new config types and defaults.
- `code/packages/sdk/src/utils/stage-motion.ts`: a way to ask whether the stage is moving.
- Public API: additive (`style.loading`).
- Docs: the two image node pages and the ledger in `AGENTS.md`.
- Open PR #1368 (image adjustments) edits the same drawing path. Whichever merges second rebases.
- No new dependencies. The video node is not affected.

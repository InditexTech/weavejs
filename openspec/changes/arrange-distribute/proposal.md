# Proposal

## Why

Align lines elements up but cannot space them. Spacing them evenly, or by an exact amount, is done by hand, and every surveyed design tool has a distribute command. This is step C of [#1339](https://github.com/InditexTech/weavejs/issues/1339).

## What Changes

- New action `distributeNodesTool`, horizontal or vertical, with four modes: equal gaps (default), equal distance between centres, between left/top edges and between right/bottom edges.
- In every mode, an exact `gap` can be given: empty space, or the distance between centres or edges. The first element stays and the rest follow.
- Reference `'selection'` (default) spreads between the two outermost elements; `'parent'` spreads from one side of the frame to the other.
- Elements in several frames are distributed frame by frame.
- When equal gaps would make elements overlap, their centres are spaced evenly instead.
- New instance methods `distributeNodes`, `canDistributeNodes` and `previewDistributeNodes`, like the align ones.
- `onNodesArranged` also reports distributes, with `operation: 'distribute'`.

Nothing existing changes behaviour. The type of `operation` gains a value.

Not included: match size, arrange layouts, rectangle or chosen-node references, whole-pixel rounding, keyboard shortcuts and a live docs demo.

## Capabilities

### New Capabilities

- `node-distribution`: spacing the selected elements: what moves, the modes, exact gaps, frames, preview and undo.

### Modified Capabilities

None. `node-alignment` keeps its requirements.

## Impact

- `code/packages/sdk`: arrange manager and geometry, a new action, `Weave` API, exports.
- Docs: build guide and API pages for the new action, instance API page, action index and navigation, release notes, `CONTEXT.md`, `AGENTS.md` ledger.
- `weavejs-frontend` needs buttons to use it.

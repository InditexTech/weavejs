# Proposal

## Why

Making several elements the same width or height is done by hand, one at a time. This completes step C of [#1339](https://github.com/InditexTech/weavejs/issues/1339).

## What Changes

- New action `matchSizeNodesTool` that gives the selected elements the same width, height or both.
- The size comes from the largest element (default), the smallest, a chosen one, or exact numbers.
- Each element keeps its centre where it is.
- Shapes, images, sticky notes, frames and videos are covered. Text, strokes, lines, arrows and groups are left as they are and reported.
- Elements that keep their proportions when resized by hand also keep them here.
- New instance methods `matchSizeNodes`, `canMatchSizeNodes` and `previewMatchSizeNodes`.
- `onNodesArranged` also reports it, with `operation: 'match-size'`.

Align and distribute do not change behaviour. The types of `operation` and of the skip reasons each gain a value.

Not included: the other element types, arrange layouts, whole-pixel rounding, keyboard shortcuts and a live docs demo.

## Capabilities

### New Capabilities

- `node-size-matching`: giving the selected elements the same size: target size, what is resized, proportions, preview and undo.

### Modified Capabilities

None.

## Impact

- `code/packages/sdk`: arrange manager, a way for each node type to say whether and how it takes a size, a new action, `Weave` API, exports.
- Docs: build guide and API pages, instance API page, action index and navigation, release notes, `CONTEXT.md`, `AGENTS.md` ledger.
- `weavejs-frontend` needs buttons to use it.

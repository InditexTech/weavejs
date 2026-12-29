# Design

## Context

`WeaveArrangeManager` (`managers/arrange.ts`) resolves layout units, measures their shape box in stage coordinates, gets moves from `getAlignMoves` (`utils/arrange.ts`) and writes positions in one undo step. `alignNodesTool` is its only caller. It refuses units that do not share a Konva parent. `setSelectedNodes` and `selectAll` do not emit `onNodesChange`; `triggerSelectedNodesEvent` does, on the next animation frame.

## Goals / Non-Goals

**Goals:**
- One place decides what an align does, for the action, the instance methods and the availability checks.
- Leave distribute (step C) able to reuse unit resolution, the result and the event.

**Non-Goals:**
- Distribute, match size, arrange layouts.
- Aligning across containers in board space (`space: 'world'` in #1339), and reparenting.
- A general `canArrangeNodes(op, ids)`: there is one operation today.

## Decisions

**A plan step between resolving and moving.** The manager builds a plan: units, the boxes and target box, skipped nodes, or a refusal reason. `alignNodes` runs it; `canAlignNodes` returns only its reason. This keeps the check and the action from disagreeing, which was defect 4 of #1339.

**The target box is an input of the pure geometry.** `getAlignMoves(boxes, alignTo, target?)`; without `target` it uses the enclosing box. Every reference becomes a target, so no new geometry per reference. `'parent'` plans one target per unit.

**Across frames, boxes are measured in frame coordinates.** Each box is converted with the inverse transform of its frame content, the target is computed over those boxes, and each delta is converted back through the same transform. Alternative: compare in board space and subtract frame origins; wrong for rotated or scaled frames.

**Default reference is not `'selection'`.** No reference means: one selected node in a frame aligns to it, anything else aligns to the selection. "One selected node" counts the selection after dropping nodes inside selected containers, not the movable ones, so a locked node never turns a selection align into a frame align.

**The preview is the same plan and moves, not applied.** `previewAlignNodes` and `alignNodes` share `plan`, the refusal and `getMoves`; the preview turns each box and target into corners in board coordinates. It flushes the pending render as align does, or it could measure an outdated canvas. Corners, not x/y/width/height, because boxes compared inside a rotated frame are rotated on the board. Across frames each target is repeated per frame, so the app never converts between frames.

**Nodes are found with one walk of the canvas.** A lookup per id grows with the selection times the board, too slow for a preview on hover.

**A block is a group of units that share one delta.** `getMoves` aligns the box of each group to the target: a group is one node with `'each'`, and the nodes of one space with `'block'`, so both modes run the same geometry and the preview needs nothing new. A block with the selection as reference has its own refusal, `block-needs-reference`, so an app can tell it from a bad reference.

**Refusal and skip reasons are string unions.** Skipped: `not-found`, `locked`, `hidden`, `fixed-type`, `held-by-user`. Refused: `busy`, `not-enough-nodes`, `block-needs-reference`, `different-containers`, `invalid-reference`, `no-direction`.

**Selection events compare ids.** The code-facing selection methods schedule one check per animation frame and emit only if the selected ids differ from the last announced ones. Existing explicit `triggerSelectedNodesEvent` calls keep emitting always. Alternative: emit on every call; loops apps that set the selection in the handler and fires for internal clear-and-restore.

**Public names.** `alignNodes`, `canAlignNodes`, `onNodesArranged`, types `WeaveArrangeReference` and `WeaveArrangeResult`, `reference` added to the trigger params.

## Risks / Trade-offs

- [Internal code calls `setSelectedNodes` in about 25 places, and five node types listen to `onNodesChange`] → check each caller, with tests for text editing, drawing tools and copy-paste.
- [Apps that call `setSelectedNodes` and then `triggerSelectedNodesEvent` get two events] → the check compares with the ids the explicit call records, so only one is emitted.
- [A rectangle or `'parent'` reference can move nodes over each other] → intended: each aligns on its own.
- [A chosen node smaller than the others, or a target outside the frame, can leave a node clipped] → positions only; reparenting is out of scope.

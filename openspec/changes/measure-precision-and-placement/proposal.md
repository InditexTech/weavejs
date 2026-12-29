# Proposal

## Why

The Measure tool places points exactly where the pointer is, so measuring against existing nodes is imprecise, there is no way to force a straight or 45-degree measure, and a new measure always lies on top of the measured edge. See issue #1322.

## What Changes

- Measure points snap, within 5 screen px, to node corners (rotation-aware) and to the alignment guides of the snapping plugin (node edges and centers, custom guides, static guides). `Cmd/Ctrl` bypasses node snapping. On by default, can be disabled by config.
- `Shift` locks the second point to the nearest of 8 headings, and still snaps to guides along that heading.
- The endpoint handles of an existing measure get the same snapping and `Shift` lock.
- New opt-in tool mode `three-click`: point A, point B, then place the measure on either side. The default stays `two-click`.
- `Shift` while separating moves the separation in steps (default 10 scene px).
- A measure joins a frame only when all of it fits inside that frame, otherwise it goes to the main layer. This is checked on creation, when a handle is released and when the measure is flipped.
- A zero-length measure is no longer created, neither by the tool nor by dragging a handle.
- The separation handle no longer uses values from before an endpoint drag.

Snapping (on by default) and the frame rule change behavior in both modes. No public API is removed or changed in an incompatible way: all new config is optional.

## Capabilities

### New Capabilities

- `measure-node/snapping`: which targets a measure point snaps to, with what tolerance and feedback, and that the two points never coincide.
- `measure-node/angle-lock`: the `Shift` heading lock for measure points.
- `measure-node/parenting`: which container a measure belongs to after it is created or edited.
- `measure-tool/three-click`: the three-click creation mode and stepped separation.

### Modified Capabilities

None.

## Impact

- `code/packages/sdk/src/nodes/measure/` and `actions/measure-tool/`: geometry, config, handles, tool states.
- `code/packages/sdk/src/plugins/nodes-snapping/`: new public methods to read and draw guides for a single point.
- `code/packages/sdk/src/nodes/{node,frame}`: new node hook giving the snap points of a node.
- Docs: Measure node and tool pages (guides and API reference), snapping plugin and node API reference, documentation ledger in `AGENTS.md`.
- Out of scope: sliding along a node edge segment, magnetic (non-strict) angle snapping, re-checking the frame when a frame is moved or resized.

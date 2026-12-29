# Proposal

## Why

Client-side export can leave its promise pending forever, and exporting an area returns only the background color. See issues #1441 and #1443.

## What Changes

- Every client-side export of nodes or of an area settles, in every return format: it resolves with the result or rejects with the error.
- The temporary stage of an export is released, also when the export fails.
- Area export draws the nodes over the background color, at any zoom and pan.
- The export tools leave export mode when the export fails, and pass the error to the caller.
- Not changed: public signatures, return types and server-side export.
- Not changed: `padding` still does not enlarge the output of a client-side area export.

## Capabilities

### New Capabilities

- `export/client-export`: how client-side export of nodes and areas settles, and what an area export contains.

### Modified Capabilities

None. `export/capture-fidelity`, from the change `capture-fixes`, covers zoom-dependent content and loading images and is not affected.

## Impact

`managers/export/export.ts`, `actions/export-stage-tool`, `actions/export-nodes-tool`, their tests, and the export methods in the SDK API reference.

Apps that worked around the blank area export (for example by drawing their own background) now get the real content.

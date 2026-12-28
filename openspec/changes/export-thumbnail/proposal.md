# Proposal

## Why

To keep a thumbnail of a board an app clones the stage, hides layers and guesses when to do it. See issue #1389.

## What Changes

- New `exportThumbnail` on the Weave instance.
- New `onDocumentSettled` event and `documentSettled` configuration.
- New node hook `getCaptureStatus`.
- No change to existing exports or events.

## Capabilities

### New Capabilities

- `export/thumbnail`: a small picture of the board, independent of the view.
- `events/document-settled`: an event for content changes that have settled.

### Modified Capabilities

None.

## Impact

`managers/export/{thumbnail,types}.ts`, `managers/document-settled.ts`, `stores/store.ts`, `weave.ts`, image node, docs. Builds on the capture fixes (#1388).

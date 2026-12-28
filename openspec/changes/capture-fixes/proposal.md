# Proposal

## Why

Thumbnails and exports of the canvas draw full-size originals of large images and keep the sizes of the zoom the user is at. See issue #1388.

## What Changes

- The wait for a downscaled bitmap is measured from the start of its job, not from the first draw.
- A low quality clone of the stage never draws a large original: it takes the bitmap or the placeholder.
- Exports lay out frame titles, the video progress bar and comment pins as at 100% zoom.
- New node hook `prepareForCapture`.
- Not changed: the pixel size of an export still follows the zoom, so that apps compensating for it keep working.

## Capabilities

### New Capabilities

- `export/capture-fidelity`: what a capture of the canvas draws, whatever the zoom and the loading state.

### Modified Capabilities

None.

## Impact

`nodes/image/{lod,image}.ts`, `nodes/{node,frame,video,comment}`, `managers/export`, `utils/capture.ts`, docs.

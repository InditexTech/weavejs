# Proposal

## Why

`WeaveImageNode.onUpdate` only loads an image when `imageURL` goes from empty to set. When `imageURL` changes from one URL to another (`updateNode`, undo/redo, a remote user, the MCP `update-node` tool), the new URL is stored but the canvas keeps drawing the old bitmap for every user until the room is reloaded. This blocks replacing an image in place. See InditexTech/weavejs#1347.

## What Changes

- `onUpdate` reloads the image once when `imageURL` changes from one non-empty value to a different one, comparing the stored strings before `urlTransformer`.
- The previous bitmap stays drawn until the new one has loaded; if the new URL fails, the previous bitmap stays and the error state is set without showing the error fallback.
- A late `onload`/`onerror` of a superseded load is ignored, so A then B then C always ends on C.
- A pending delayed load for the old URL is cancelled and its retry counter is reset.
- If the node has an open crop, the client that owns the crop cancels it before the reload; other clients just reload.
- The upload flow (`saveImageUrl`) and moves, resizes, crops and flips do not trigger a reload.

## Capabilities

### New Capabilities
- `image-node/url-reload`: reloading an image node when its `imageURL` changes to a different non-empty value.

### Modified Capabilities

## Impact

- `code/packages/sdk/src/nodes/image/image.ts` (`onUpdate`, `preloadImage`, `loadImage`).
- Tests in `code/packages/sdk/src/nodes/image/__tests__/`.
- Docs: `main:build/nodes/image.adoc`, `sdk:api-reference/nodes/image.adoc`, ledger row in `AGENTS.md`.
- No API change. Server-side rendering is not affected.

---
name: weave-ssr-export
description: Render and export a Weave.js room on the server without a browser, for example to generate a PNG. Use for server-side rendering tasks.
---

# Server-side rendering and export

The page `main/build/server-side-rendering.md` in the documentation for the installed version has the full walkthrough and code. Read it before writing anything; this skill is the checklist.

## Steps

1. Install the native canvas package for the backend you choose, in the version the SDK requires. They are optional peer dependencies, so npm does not install them: `canvas` for `setupCanvasBackend()` or `skia-canvas` for `setupSkiaBackend()`, both from `@inditextech/weave-sdk/server`. Also install the standalone store and the Konva base renderer packages.
2. Register fonts on the chosen backend before setting it up, then call the setup function.
3. Create the instance with the standalone store (from `@inditextech/weave-store-standalone/server`) holding the room data, and the base renderer. Register every node type the room contains, because a type without a handler is skipped. No actions or plugins are needed. There is no container on the server, so set the stage size.
4. Image and video URLs relative to the browser do not work on the server: set the `urlTransformer` of those nodes.
5. Register the listeners for `onRoomLoaded` and the async elements before calling `start()`, then wait until the room is loaded and `asyncElementsLoaded()` is true.
6. Call `exportNodesServerSide` (an empty list of ids exports everything), then `destroy()` the instance.
7. Composite the returned tiles into the final image with the library the page uses.

## Verify

Run the project's type check or build and fix every error before you finish. Run it on a saved room that has text, an image and a rectangle. Check the output image is not blank and that the process exits (a leaked instance keeps it alive).

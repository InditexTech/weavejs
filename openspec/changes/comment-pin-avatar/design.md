# Design

## Context

Today the pin is a `Konva.Group` built in `WeaveCommentNode.onRender`: a teardrop background shape, a `Konva.Circle` badge (`<id>-circle-big-name`) and a `Konva.Text` with the initials (`<id>-big-name`). Both badge nodes start hidden and are shown in the `IDLE` branch of `onUpdate`; `expandNode` and `contractNode` reposition them. `normalizeNodeSize` counter-scales every node to cancel stage zoom, so a pin has a constant on-screen size. The comment node has no image loading of its own and the image node's per-instance `imageSource` record is not reusable. See proposal.md for motivation (#1329).

Two Konva facts matter here: `fillPriority` defaults to `'color'`, so a pattern fill is ignored unless the priority is switched to `'pattern'`; and a `Konva.Circle` has its local origin at its center.

## Goals / Non-Goals

**Goals:**
- Show the author photo on the existing circle with minimal new geometry.
- Keep the initials path untouched as placeholder and fallback.
- Stay safe against late or failed loads and against pins destroyed mid-load.

**Non-Goals:**
- A shared, general-purpose image cache for all nodes.
- Offscreen downscaling of large photos (the pin's on-screen size is constant, and plain pattern fill is enough until real avatars prove otherwise).
- Clipping long initials, a ring or stroke around the photo, retry/backoff of failed URLs.
- Anything DOM-based (tracked in #1333).

## Decisions

**1. Draw the avatar as a pattern fill on the existing circle.** `fillPatternImage` on `circle-big-name`, with `fillPriority: 'pattern'`. Alternatives: a clipped `Konva.Image` in a group (two nodes to position in create/expand/contract, clip function) or reusing `WeaveImageNode` (heavy, per-node loading state, transformer logic). The circle is already positioned by `expandNode`/`contractNode`, so the pattern follows for free.

**2. Cover fit, computed once per loaded image.** With `d = 2 * circle.radius()`, `s = d / min(w, h)`:
- `fillPatternScale = { x: s, y: s }`
- `fillPatternOffset = { x: w / 2, y: h / 2 }`
- `fillPatternX = 0`, `fillPatternY = 0` (circle origin is its center)
- `fillPatternRepeat = 'no-repeat'`

The image size is `naturalWidth`/`naturalHeight`, falling back to `width`/`height`, because server-side canvases (skia-canvas) only expose the latter. A missing or non-positive size is treated as a failed load, so the pin keeps the initials instead of producing NaN pattern attributes that throw at draw time.

`normalizeNodeSize` changes the node's `scale`, not `fillPattern*`, and the radius is constant, so nothing is recomputed on zoom, expand or contract. Verify against Konva's pattern transform order in the first test; if offset/scale order differs from this assumption, adjust the maths, not the approach.

**3. Hide the initials with opacity, not visibility.** The `IDLE` branch of `onUpdate` calls `show()` on the initials text, so toggling `visible` would be overridden. While an avatar is applied the text gets `opacity: 0`; removing the avatar restores `opacity: 1`. The text stays in the tree, so fallback is a state flip.

**4. One `applyAvatar(commentNode)` entry point, called at the end of `onRender` and from `onUpdate`.** It reads `getUserImage?.(commentModel)`:
- no function or `undefined`: clear any avatar (pattern, priority, text opacity) and return;
- URL equal to the one already applied or in flight on that circle: nothing to do;
- otherwise record the URL on the circle (`avatarUrl` attr) as the "requested" token, keep initials, request the image, and on resolve apply only if the circle is still attached to a parent and its `avatarUrl` still equals the resolved URL. Then `getLayer()?.batchDraw()`.

This handles URL change, URL removal, destroyed pins and out-of-order loads with one comparison.

**5. Cache on the node handler instance, not a module global.** A `Map<string, Promise<HTMLImageElement | null>>` keyed by crossOrigin mode plus URL, owned by `WeaveCommentNode`. All pins go through one handler, so they share loads; tests get a fresh cache per node instance; it is released in `onDestroyInstance`. A promise stores in-flight loads so concurrent pins join one request. A failed load resolves to `null` and stays cached, so the URL is not refetched. This refines the earlier "module-local" idea, with the same sharing and a cleaner lifecycle.

**6. Cross-origin as config.** `WeaveCommentNodeConfig.crossOrigin` (type `ImageCrossOrigin` from `@inditextech/weave-types`, same as the image node), default `'anonymous'` in `WEAVE_COMMENT_NODE_DEFAULTS`, set on the `HTMLImageElement` via `Konva.Util.createImageElement()` before `src`.

**7. API shape.** `getUserImage?: (comment: T) => string | undefined` on `WeaveCommentNodeModel`. Sync, URL-only. Alternatives (returning an `HTMLImageElement`, or a promise) were not chosen: the issue asks for a URL, and a promise adds lifecycle questions for little gain.

## Risks / Trade-offs

- **Pattern maths differs from the assumption** → covered by a test on the resulting pattern attributes, plus a quick visual check in the frontend.
- **Unbounded cache** → entries are one image per distinct author URL, released with the handler; acceptable for avatars. Add eviction only if it ever matters.
- **Host server without CORS headers** → the load fails and the pin falls back to initials; documented, with `crossOrigin` as the escape hatch.
- **A failed URL is never retried while the handler lives** → keeps the "no retry storm" guarantee; a changed URL (for example a cache-busted one) loads fresh.
- **Soft rendering of tiny source images** → a very small source scaled up looks soft; the host controls the source.
- **Export** → not verified that the `commentsLayer` is part of exports (exports take a node list). If it is, `crossOrigin: 'anonymous'` keeps the canvas untainted; if not, the setting is simply unused for export.

## Migration Plan

Additive and optional; no migration. Rollback is removing the optional field. Existing hosts are unaffected.

## Open Questions

- Version for `:page-since:` on the docs, known at release time.

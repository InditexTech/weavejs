# Proposal

## Why

The pin that `WeaveCommentNode` draws on the canvas can only show the author's text initials, even when the host app has the author's photo. In weavejs-frontend (InditexTech/weavejs-frontend#242) the comments panel and the comment popover already show the photo with an initials fallback, so the same author looks different in the list and on the canvas. Tracked in InditexTech/weavejs#1329.

## What Changes

- Add an optional `getUserImage?: (comment: T) => string | undefined` to `WeaveCommentNodeModel`.
- When it returns a URL, the pin draws the author photo, cover-fitted and clipped to the existing circle (`Konva.Circle` with `fillPatternImage`), in place of the initials.
- Initials stay as the placeholder while the image loads, and as the fallback when `getUserImage` is absent, returns `undefined`, or the image fails to load. With no `getUserImage` the pin behaves exactly as today.
- Images are loaded through a small module-local URL-to-image cache owned by the comment node, so pins of the same author share one load, and a failed URL is remembered so it is not refetched per pin.
- Add an optional `crossOrigin` field to `WeaveCommentNodeConfig`, defaulting to `'anonymous'`, applied to the avatar loader so the canvas is not tainted.
- The avatar follows the model: when the URL for a pin changes on update, the pin shows the new image; a load that finishes after the pin was destroyed or its URL changed is ignored.
- Document the new field on the comment node pages and add the ledger rows.

Not changing: the two-letter layout of the initials text (very long short names are still not clipped; separate concern), `WeaveCommentsRendererPlugin`, `WeaveCommentToolAction`, `WeaveImageNode`, and the existing `style` object. Comments v2 (DOM-rendered, customizable) is tracked separately in InditexTech/weavejs#1333 and is out of scope here.

Non-breaking: every addition is optional.

## Capabilities

### New Capabilities
- `comment-node/pin-avatar`: optional author image on the comment pin, with initials as placeholder and fallback, cached loading, cross-origin handling and update behavior.

### Modified Capabilities
<!-- None: no existing spec covers the comment node. -->

## Impact

- `code/packages/sdk/src/nodes/comment/types.ts`: `WeaveCommentNodeModel.getUserImage`, `WeaveCommentNodeConfig.crossOrigin`.
- `code/packages/sdk/src/nodes/comment/constants.ts`: `crossOrigin` default.
- `code/packages/sdk/src/nodes/comment/comment.ts`: avatar application in `onRender` and `onUpdate`, module-local image cache.
- `code/packages/sdk/src/nodes/comment/__tests__/comment.test.ts`: new tests.
- Docs: `main:build/nodes/comment.adoc` and the sdk API reference page for the comment node (`sdk:api-reference/nodes/comment.adoc`), plus ledger rows in `AGENTS.md`.
- The PR must close #1329 with `Closes #1329`. `code/CHANGELOG.md` is not edited.
- No new dependencies. Backend/SSR is unaffected: the comment node is not rendered server-side.

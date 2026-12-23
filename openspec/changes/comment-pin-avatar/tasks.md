# Tasks

## 1. API surface and defaults

- [x] 1.1 Add optional `getUserImage?: (comment: T) => string | undefined` to `WeaveCommentNodeModel` and optional `crossOrigin` (`ImageCrossOrigin`) to `WeaveCommentNodeConfig` in `code/packages/sdk/src/nodes/comment/types.ts`, and the `crossOrigin: 'anonymous'` default in `WEAVE_COMMENT_NODE_DEFAULTS` (`constants.ts`). Verify `npm run types:check` in `code/packages/sdk` passes, existing comment tests still pass unchanged, and a test shows the default config resolves `crossOrigin` to `'anonymous'` and a configured value overrides it.

## 2. Image loading and cache

- [x] 2.1 Add the per-handler image cache in `comment.ts`: a `Map` of promises keyed by crossOrigin mode plus URL, created in `initialize()`, resolving to the loaded `HTMLImageElement` or `null` on error, released in `onDestroyInstance`. Verify with tests that two requests for the same URL create one image element, a failed URL resolves `null` and is not requested again, and a different crossOrigin mode or URL loads separately.
- [x] 2.2 Verify the image element gets `crossOrigin` set from config before `src` (assert on the created element in the test from 2.1).

## 3. Avatar on the pin

- [x] 3.1 Implement `applyAvatar(commentNode)` per design decisions 1, 2, 3 and 4 and call it at the end of `onRender` and from `onUpdate`. It sets `fillPatternImage`, `fillPriority: 'pattern'`, cover-fit scale/offset, X/Y 0 and `no-repeat` on `circle-big-name`, sets initials `opacity: 0`, and calls `getLayer()?.batchDraw()` after the async load. Verify with tests: no `getUserImage` and `undefined` leave the pin identical to today; a loaded square, landscape and portrait image produce the expected scale and offset (shorter side equals diameter); initials are placeholder while loading and fallback when the load fails.
- [x] 3.2 Handle updates and stale loads: clearing the avatar (pattern, priority, initials opacity back to 1) when the URL becomes `undefined`, applying a changed URL, and ignoring a late load when the circle is destroyed or its `avatarUrl` token changed. Verify with tests for URL change, URL removal, pin destroyed before load, and previous URL resolving after the new one.
- [x] 3.3 Verify the avatar survives pin state changes: after `expandNode`/`contractNode` and the `IDLE` branch `show()` of the initials, the initials stay at opacity 0 and the pattern remains set; background colour, hit area, drag and emitted events are unchanged. Cover with tests that run the expand, contract and idle transitions on a pin with a loaded avatar.
- [x] 3.4 Run `npm run lint` and `npm test` in `code/packages/sdk` and verify both pass with the comment node tests included.

## 4. Documentation

- [x] 4.1 Document `getUserImage` and `crossOrigin` on `docs/src/modules/sdk/pages/api-reference/nodes/comment.adoc` (model and config listings, fallback behaviour, cross-origin note) and describe the avatar in `docs/src/modules/main/pages/build/nodes/comment.adoc`. Verify `docouture build` (from the repo root) completes without errors.
- [x] 4.2 Add the ledger rows to `AGENTS.md` for both pages (derived from `code/packages/sdk/src/nodes/comment/{types,constants,comment}.ts`, status `unreleased`) and `:page-since:` only if the release version is known. Verify the rows exist and `docouture doctor` passes.

## 5. Backend findings (weavejs-backend#217)

- [x] 5.1 Size the avatar from `naturalWidth`/`naturalHeight` with a fallback to `width`/`height`, and treat a missing or non-positive size as a failed load. Verify with tests for an image that only exposes `width`/`height` (correct cover fit) and an image with no usable size (initials kept, no NaN pattern).
- [x] 5.2 Add `avatarLoadTimeoutMs` (default 10000) to the config and track each avatar load as an async element: register on start, settle exactly once on apply, failure, no usable size, URL change or removal, pin destroy, `onDestroyInstance` and timeout. Verify with tests for each settle path, the default and configured timeout, the late image after the timeout, and no tracking without a URL or with an unchanged URL.
- [x] 5.3 Document `avatarLoadTimeoutMs` and the async-element behavior on the comment pages. Verify `docouture build` has no errors.

## 6. Integration check

- [ ] 6.1 In a host app (or the weavejs-frontend showcase), provide `getUserImage` for a few comments, including one that returns `undefined` and one with a broken URL, and verify on the canvas that photos show cover-fitted in the circle, initials show for the other two, and the pin looks the same at several zoom levels and when expanded.
- [ ] 6.2 Prepare the PR with `Closes #1329` in the description and leave `code/CHANGELOG.md` untouched; verify the PR is linked to the issue.

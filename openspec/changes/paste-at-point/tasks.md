# Tasks

## 1. Paste at a point: padding

- [x] 1.1 In `copy-paste-nodes.ts` `handlePaste`, remove the `paddingOnPaste` term from the main-layer branch of the `position` case, and skip `updateInternalPastePadding()` when `position` is given. Verify with unit tests: paste at a point twice with padding enabled lands on the point both times; a plain paste after it is offset by one step.
- [x] 1.2 Update `docs` for the copy-paste plugin (`main:build/plugins/copy-paste-nodes.adoc` and the SDK API reference page) to say `paddingOnPaste` applies only to pastes without a point. Verify with `docouture build` in `docs/`. Add the ledger row in `AGENTS.md`.

## 2. Camera after a paste

- [x] 2.1 Add `onlyIfNeeded` (default `false`) to `fitToElements`, `fitToNodes`, `fitToSelection`, `fitToArea` and the fit-to-selection tool params; with `smartZoom` and `onlyIfNeeded`, return without changes when the box plus `fitToSelection.padding` is inside the viewport. Verify with stage-zoom tests: default still recentres a visible box; `onlyIfNeeded` leaves it untouched; box outside but fitting recentres; box too large zooms; the tool passes the option through.
- [x] 2.2 Add `fitOnPaste` (default `true`) to the plugin config type and defaults, add the `{ fit?: boolean }` third argument to `paste`, pass it to `handlePaste`, and skip the `fitToSelectionTool` trigger when the effective value is false while still selecting and emitting `onPaste`. Pass `onlyIfNeeded: !!position` to the fit, so a paste at a point is quiet when the nodes are visible and a plain paste recentres as before. Verify with unit tests for config off, call off, call on over config off, default, and `onlyIfNeeded` for plain paste (false) and paste at a point (true).
- [x] 2.3 Document `fitOnPaste`, the `paste` options and the smart-zoom behaviour in the copy-paste and stage-zoom plugin pages (guide and SDK reference). Verify with `docouture build`; add ledger rows.

## 3. Media tools at a stage point

- [x] 3.1 Add the shared helper that converts a stage point to container-local coordinates when no explicit container was given, and use it in the image tool `handleAdding`. Verify with a unit test: frame at (-3000, -2500), point (-2300, -1800) gives an image at that stage position inside the frame; main layer unchanged; explicit container keeps the position local (stage drop).
- [x] 3.2 Use the helper in the images tool and the video tool. Verify with unit tests equivalent to 3.1, and that the images tool does not convert twice.
- [x] 3.3 Add a `getMousePointer(point)` test that pins the unchanged behaviour (point returned as given, container under it). Verify the existing targeting tests still pass.
- [x] 3.4 Document the position rule (stage coordinates without a container, local with a container) in the image, images and video tool pages (guide and SDK reference). Verify with `docouture build`; add ledger rows.

## 4. Wrap-up

- [x] 4.1 Run the SDK test suite, lint and type check in `code/`, and `docouture build`. Verify all pass.
- [ ] 4.2 Open the PR with `Closes #1356` in the description. Verify the PR shows the linked issue.

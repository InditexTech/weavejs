## Changelog

Do not edit `code/CHANGELOG.md`. The release job generates its entries from the issues that merged PRs close (`.github/scripts/changelog-from-prs.mjs`). Every PR must be linked to its issue with `Closes #<n>` in the description or from the Development sidebar; a plain `#<n>` mention does not count. The entry is the issue title, verbatim, and its section comes from the issue labels (`security` → Security, `bug` → Fixed, `enhancement` or `kind/feature` → Added, otherwise Changed); issues labelled `internal` or `kind/internal` get no entry. Fix an entry by editing the issue title or labels.

## Agent skills

### Issue tracker

Issues live in GitHub Issues (`InditexTech/weavejs`). See `docs/agents/issue-tracker.md`. That file also says when to propose an agent eval run (never run one without the user's confirmation); the evals are documented in `docs/evals/README.md`.

### Triage labels

Default label vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context — one `CONTEXT.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Testing a local build

To try an unreleased build in `weavejs-frontend` or `weavejs-backend`, run `npm run publish:local` in `code/` (and `npm run local:up`, `local:clean`, `local:down` around it). It publishes only to the Verdaccio at `http://localhost:4873/`, ignoring every npm config on the machine. Never run `npm run publish:snapshot` or `npm publish` for this: they use the machine's npm config and can publish to public npm. The full flow, including how to consume the build and go back to released versions, is in `CONTRIBUTING.md` ("Testing a build in another repository (Verdaccio)"). A lockfile must never mention `localhost`; check with `grep -c localhost package-lock.json`.

<!-- docouture:start - managed by docouture; edits inside this block are overwritten by `docouture new`/`docouture upgrade` -->
# Weave.js documentation

This repository's `docs/` directory is an Antora documentation site, scaffolded by
`docouture new` (`@inditextech/docouture-cli`). This file is the baseline for any coding agent
(OpenCode, Claude Code, Codex, Cursor, …) working on it — house rules, commands and where
to look for more.

## Layout

```
docs/
  antora-playbook.yml          build entry point: site title, content sources, UI bundle
  antora-playbook.local.yml    used by `docouture dev` and PR verification — builds HEAD only
  src/
    antora.yml                 component descriptor: name, title, version, nav
    modules/
      ROOT/                    the home page only — no nav.adoc of its own
      main/                    the default content module — every other page starts here
        nav.adoc               the navigation tree
        pages/*.adoc           one page per file — these become site URLs
```

The nesting (`docs/src/...`) is intentional, and so is `ROOT` + `main` both existing from
the start — see the `docouture-docs-internals` skill (below).

## Commands

Run from the repository root (or pass `--dir <path>` to any of them):

| command                         | does                                                                                         |
| ------------------------------- | -------------------------------------------------------------------------------------------- |
| `docouture dev [--port <port>]` | build the site and serve it with live reload, rebuilding on every change                     |
| `docouture build`               | build the site once (`npm run build` under `docs/`)                                          |
| `docouture doctor`              | check Node version, the four names that must agree, git history and that antora is installed |

`docs/package.json` also exposes `npm run build`/`npm run dev` directly if you'd rather not
go through the `docouture` CLI.

## Conventions

- Every page lives at `docs/src/modules/<module>/pages/*.adoc` and must have an `xref:`
  entry in that module's `nav.adoc`, or it builds but is unreachable from the navigation.
- A build failure on an error is expected behaviour here, not a bug — `antora-playbook.yml`
  sets `runtime.log.failure_level: error`. A broken `xref:`, a missing include target or an
  authoring mistake reported by a docouture extension fails the build. Warnings (an
  undefined attribute reference, an out-of-sequence section level) are logged but do not.
- Run `docouture doctor` after any structural change (renaming the component, moving
  `antora.yml`, editing `package.json`'s `name`) — it's the fast way to catch the four names
  drifting out of agreement.

## Skills

Docs-authoring skills are not scaffolded here — `docouture new`/`docouture upgrade` only
opinionate on the starter site and its GitHub workflows. Install them yourself, once, with:

```
npx skills@latest add InditexTech/docouture --all
```

(or `--skill <name>` for one at a time). This installs:

- **`docouture-getting-started`** — start here on a brand-new site: scaffolding (if not done
  yet), planning what to document, sourcing content from wherever it actually lives
  (existing docs, README, or the code itself). Hands off to the skills below for mechanics
  and content once a decision is made.
- **`docouture-documenting-changes`** — the re-entry point once the site exists: a feature,
  change, deprecation or fix landed in the repo, and the docs need to catch up. This is
  the one to reach for day to day, not `docouture-getting-started`.
- **`docouture-authoring-guides`** — what to actually write on each page: purpose, section
  skeleton, per-section instructions, a copyable AsciiDoc starting point and a quality
  checklist, for every page in the standard structure plus the home page.
- **`docouture-writing-docs-pages`** — authoring AsciiDoc content: the language itself,
  `xref:` references, `nav.adoc`, admonitions, code blocks, and this site's own custom
  blocks (`[tabs]`, `[cards]`, `[accordion]`, …).
- **`docouture-docs-internals`** — the playbook, the component descriptor, the four names
  that must agree, the home-page vs. content-page patterns, and how a site grows beyond
  its default `ROOT` + `main` modules.
- **`docouture-docs-versioning`** — only relevant when this site was scaffolded with
  `--mode versioned`: cutting releases, `docouture version`, `docs/.release-version` and the
  alternative version sources (`docouture version-source`).

<!-- docouture:end -->

## Documentation state

Release notes pattern: **every released version gets a `release-notes/X.Y.Z.adoc` page, whatever the release type** (major, minor, patch or hotfix); never only majors. Write the page in the same change that cuts or prepares the release, seeding it with `node .github/scripts/release-notes-seed.mjs X.Y.Z --write` and then editing it. The **current major** lists every one of its versions. **Older majors** keep their `N.0.0` page, their minors with user-facing changes and only their *last patch*; when a new major ships, drop the previous major's other patch pages from the nav and the index (the files can stay). Every major is a `vN.x` menu in `nav.adoc` and a `== N.x` section in the index, newest first. Add a ledger row for each new page. Releases cut before this pattern that have no page (5.2.0, 5.5.0, other patches and minors with no user-facing change) are listed only in the Changelog.

Page metadata for agents: pages can declare `:page-kind:` (one of docouture's kinds: `concept`, `tutorial`, `guide`, `reference`, `migration`, `release-notes`, `faq` or `contributing`; not defaulted, so most pages have none), `:page-since:` (the version that introduced the feature), `:page-deprecated:` with an optional `:page-replaced-by:` (the page ID of the replacement, e.g. `main:build/nodes/polygon.adoc`) and `:page-symbols:` (comma-separated exported names the page documents). Every page whose title says "(deprecated)" should declare `:page-deprecated:`. They feed the manifest and chunks that the docs build publishes under `_agent/` (built by `@inditextech/docouture-antora-extensions`); an unknown kind, a malformed `since` or an unknown replacement fails the docs build.

<!-- maintained by the docouture-documenting-changes skill — do not hand-edit structure, only content -->

| doc page          | derived from          | status |
| ----------------- | --------------------- | ------ |
| index.adoc (home) | manual (hand-written) | —      |
| main:build/actions/rectangle-tool.adoc | `code/packages/sdk/src/actions/rectangle-tool/rectangle-tool.ts`, `code/packages/sdk/src/actions/shared/shape-geometry.ts` | released in 5.7.0 |
| main:build/actions/ellipse-tool.adoc | `code/packages/sdk/src/actions/ellipse-tool/ellipse-tool.ts`, `code/packages/sdk/src/actions/shared/shape-geometry.ts` | released in 5.7.0 |
| main:build/actions/polygon-tool.adoc | `code/packages/sdk/src/actions/polygon-tool/polygon-tool.ts`, `code/packages/sdk/src/nodes/polygon/presets.ts`, `code/packages/sdk/src/actions/shared/shape-geometry.ts` | released in 5.7.0 |
| main:build/actions/regular-polygon-tool.adoc | `code/packages/sdk/src/actions/regular-polygon-tool/regular-polygon-tool.ts`, `code/packages/sdk/src/actions/shared/shape-geometry.ts` | released in 5.7.0 |
| sdk:api-reference/actions/rectangle-tool.adoc | `code/packages/sdk/src/actions/rectangle-tool/rectangle-tool.ts`, `code/packages/sdk/src/actions/shared/shape-geometry.ts` | released in 5.7.0 |
| sdk:api-reference/actions/ellipse-tool.adoc | `code/packages/sdk/src/actions/ellipse-tool/ellipse-tool.ts`, `code/packages/sdk/src/actions/shared/shape-geometry.ts` | released in 5.7.0 |
| sdk:api-reference/actions/polygon-tool.adoc | `code/packages/sdk/src/actions/polygon-tool/polygon-tool.ts`, `code/packages/sdk/src/nodes/polygon/presets.ts`, `code/packages/sdk/src/actions/shared/shape-geometry.ts` | released in 5.7.0 |
| sdk:api-reference/actions/regular-polygon-tool.adoc | `code/packages/sdk/src/actions/regular-polygon-tool/regular-polygon-tool.ts`, `code/packages/sdk/src/actions/shared/shape-geometry.ts` | released in 5.7.0 |
| main:build/nodes/image.adoc | `code/packages/sdk/src/nodes/image/{image,types,crop}.ts` | released in 5.7.0 |
| sdk:api-reference/nodes/image.adoc | `code/packages/sdk/src/nodes/image/{image,types,crop}.ts` | released in 5.7.0 |
| sdk:api-reference/weave/index.adoc | `code/packages/sdk/src/weave.ts` (`flipImage`) | released in 5.7.0 |
| sdk:api-reference/nodes/stroke.adoc | `code/packages/sdk/src/nodes/stroke/{types,constants,stroke}.ts`, `render/*` (stroke look, `setLookPreview`) | released in 5.8.0 |
| sdk:api-reference/actions/brush-tool.adoc | `code/packages/sdk/src/actions/brush-tool/{types,constants,profiles}.ts`, `code/packages/sdk/src/actions/brush-tool/brush-tool.ts` (input profiles, `setInputProfile`) | released in 5.8.0 |
| sdk:api-reference/actions/brush-tuning.adoc | `code/packages/sdk/src/actions/brush-tool/tunables/*` (descriptors, presets, scenarios, config export), `code/packages/sdk/src/nodes/stroke/{types,constants}.ts` (`WeaveStrokeLook`) | released in 5.8.0 |
| sdk:api-reference/plugins/brush-lab.adoc | `code/packages/sdk/src/plugins/brush-lab/*`, `code/packages/sdk/src/index.lab.ts` | released in 5.8.0 |
| main:build/actions/brush-tool.adoc (pens) | `code/packages/sdk/src/actions/brush-tool/brush-tool.ts` (`setInstrument`), `code/packages/sdk/src/actions/brush-tool/tunables/presets.ts` (instruments) | released in 5.11.0 |
| sdk:api-reference/actions/brush-tool.adoc (instruments and rendered previews, speed pressure, Shift lock) | `code/packages/sdk/src/actions/brush-tool/{brush-tool,types}.ts`, `code/packages/sdk/src/actions/brush-tool/tunables/{presets,config-io}.ts`, `code/packages/sdk/src/actions/brush-tool/stages/{pressure,heading-lock}.ts` | released in 5.11.0 |
| sdk:api-reference/actions/brush-tuning.adoc (`ends`, `variance`, `width.easing`, `width.nibAngle`, `width.nibContrast`, `pressure.synth`, `capture.shiftLock`) | `code/packages/sdk/src/actions/brush-tool/tunables/descriptors.ts`, `code/packages/sdk/src/nodes/stroke/{types,constants}.ts` | released in 5.11.0 |
| sdk:api-reference/nodes/stroke.adoc (`ends`, `variance`, easing, nib) | `code/packages/sdk/src/nodes/stroke/{types,constants,stroke}.ts`, `render/{look,round-outline,width-context}.ts` | released in 5.11.0 |
| sdk:api-reference/nodes/stroke.adoc (rendered geometry, erasures, visible range of a piece, erase mask, what is left to see, the box and the pick area of an erased stroke, the line reaches its last point) | `code/packages/sdk/src/nodes/stroke/stroke.ts` (`getRenderedGeometry`, `setEraseMask`, `getVisibleExtent`, `getVisibleWindow`, `getPiecePlan`, `erasedInkBounds`, `drawHitShape`, `scaleReset`, `resamplePoints`), `code/packages/sdk/src/nodes/stroke/render/{erasure,ink-bounds,visible-range}.ts` | released in 5.11.0 |
| main:build/actions/stroke-eraser-tool.adoc | `code/packages/sdk/src/actions/stroke-eraser-tool/*`, `code/packages/sdk/src/nodes/stroke/render/erasure.ts`, `code/packages/sdk/src/nodes/stroke/render/visible-range.ts` | released in 5.11.0 |
| sdk:api-reference/actions/stroke-eraser-tool.adoc (the eraser shape and size, what is saved, the pieces, the limits) | `code/packages/sdk/src/actions/stroke-eraser-tool/{stroke-eraser-tool,local-space,constants,types}.ts`, `code/packages/sdk/src/nodes/stroke/render/{erasure,ink-bounds,visible-range}.ts` | released in 5.11.0 |
| sdk:api-reference/actions/brush-tool.adoc (saved line within a bound of the drawn one: `finalizeMaxDeviationPx`, `finalize.maxDeviationPx`; no shift from box padding; glide of a stabilized end: `catchUpMs`) | `code/packages/sdk/src/actions/brush-tool/{brush-tool,types,constants}.ts`, `code/packages/sdk/src/actions/brush-tool/stages/refine.ts` | released in 5.11.0 |
| sdk:api-reference/actions/brush-tuning.adoc (`finalize.maxDeviationPx`) | `code/packages/sdk/src/actions/brush-tool/tunables/descriptors.ts` | released in 5.11.0 |
| sdk:api-reference/actions/brush-tool.adoc (pens that follow a fast stroke closely and end rounded: `stabilizer.dCutoff`, pen/brush/marker/highlighter definitions; a stabilized stroke completed along the way the pen went) | `code/packages/sdk/src/actions/brush-tool/tunables/presets.ts`, `code/packages/sdk/src/actions/brush-tool/stages/{stabilizer,completion}.ts`, `code/packages/sdk/src/actions/brush-tool/brush-tool.ts` | released in 5.11.0 |
| sdk:api-reference/actions/brush-tuning.adoc (`stabilizer.dCutoff`) | `code/packages/sdk/src/actions/brush-tool/tunables/descriptors.ts`, `code/packages/sdk/src/actions/brush-tool/stages/stabilizer.ts` | released in 5.11.0 |
| sdk:api-reference/nodes/stroke.adoc (tapers of a stroke shorter than both) | `code/packages/sdk/src/nodes/stroke/render/look.ts` (`halfWidthAt`) | released in 5.11.0 |
| sdk:api-reference/nodes/stroke.adoc (rendered ink bounds, picking, and halos for untouched strokes and dots) | `code/packages/sdk/src/nodes/stroke/stroke.ts` (`onRender`, `getClientRect`, `inkBounds`, `drawHitShape`), `code/packages/sdk/src/nodes/stroke/render/{ink-bounds,hit-outline}.ts`, `code/packages/sdk/src/plugins/nodes-multi-selection-feedback/nodes-multi-selection-feedback.ts` | released in 5.11.0 |
| main:build/nodes/text-v2.adoc | `code/packages/sdk/src/nodes/text-v2/*` | released in 5.7.1 |
| sdk:api-reference/nodes/text-v2.adoc | `code/packages/sdk/src/nodes/text-v2/*` | released in 5.7.1 |
| main:build/actions/text-tool.adoc | `code/packages/sdk/src/actions/text-tool/text-tool.ts` | released in 5.7.0 |
| sdk:api-reference/actions/text-tool.adoc | `code/packages/sdk/src/actions/text-tool/text-tool.ts` | released in 5.7.0 |
| sdk:api-reference/nodes/rectangle.adoc | `code/packages/sdk/src/nodes/rectangle/types.ts`, `code/packages/sdk/src/nodes/shared/shape-label*.ts` | released in 5.7.0 |
| sdk:api-reference/nodes/ellipse.adoc | `code/packages/sdk/src/nodes/ellipse/types.ts`, `code/packages/sdk/src/nodes/shared/shape-label*.ts` | released in 5.7.0 |
| sdk:api-reference/nodes/polygon.adoc | `code/packages/sdk/src/nodes/polygon/types.ts`, `code/packages/sdk/src/nodes/shared/shape-label*.ts` | released in 5.7.0 |
| sdk:api-reference/nodes/node.adoc | `code/packages/sdk/src/nodes/node.ts` (`setNodeInstanceListener`) | released in 5.7.0 |
| sdk:api-reference/actions/action.adoc | `code/packages/sdk/src/actions/action.ts` | released in 5.8.0 |
| sdk:api-reference/plugins/plugin.adoc | `code/packages/sdk/src/plugins/plugin.ts` | released in 5.8.0 |
| sdk:api-reference/nodes/node.adoc (hooks) | `code/packages/sdk/src/nodes/node.ts` | released in 5.8.0 |
| types:api-reference/types.adoc (base interfaces) | `code/packages/types/src/base/{node,action,plugin}.ts` | released in 5.8.0 |
| main:build/nodes/text-v2.adoc (paragraph indent) | `code/packages/sdk/src/nodes/text-v2/{model.ts,layout/engine.ts,edit/model.ts}` | released in 5.8.0 |
| sdk:api-reference/nodes/text-v2.adoc (paragraph indent, `getSelectionFormat().indent`) | `code/packages/sdk/src/nodes/text-v2/{model.ts,layout/engine.ts,edit/model.ts}` | released in 5.8.0 |
| sdk:api-reference/weave/index.adoc (base interfaces) | `code/packages/types/src/base/{node,action,plugin}.ts` | released in 5.8.0 |
| main:build/nodes/frame.adoc (edge selection) | `code/packages/sdk/src/nodes/frame/{frame,constants,types,hit-region}.ts` | released in 5.8.0 |
| sdk:api-reference/nodes/frame.adoc (`edgeHitWidth`) | `code/packages/sdk/src/nodes/frame/{frame,constants,types,hit-region}.ts` | released in 5.8.0 |
| sdk:api-reference/nodes/text-v2.adoc (list marker alignment) | `code/packages/sdk/src/nodes/text-v2/layout/engine.ts` | released in 5.8.0 |
| main:build/nodes/sticky-note.adoc | `code/packages/sdk/src/nodes/sticky-note/*` | released in 5.9.0 |
| main:build/actions/sticky-note-tool.adoc | `code/packages/sdk/src/actions/sticky-note-tool/*` | released in 5.9.0 |
| sdk:api-reference/nodes/sticky-note.adoc | `code/packages/sdk/src/nodes/sticky-note/*`, `code/packages/sdk/src/nodes/shared/shape-label.utils.ts` | released in 5.9.0 |
| sdk:api-reference/actions/sticky-note-tool.adoc | `code/packages/sdk/src/actions/sticky-note-tool/*` | released in 5.9.0 |
| main:build/server-side-rendering.adoc | `code/packages/sdk/src/backend.ts`, `code/packages/sdk/src/stores/store.ts` (`cancelPendingRender`), `code/packages/sdk/src/weave.ts` (`destroy`, `exportNodesServerSide`), `code/packages/sdk/src/nodes/video/video.ts`, `code/packages/store-standalone/src/store-standalone.ts` | released in 5.9.0 |
| sdk:api-reference/weave/index.adoc (`exportNodesServerSide` / `exportAreaServerSide` signatures) | `code/packages/sdk/src/weave.ts` | released in 5.9.0 |
| store-websockets:index.adoc (Redis horizontal sync needs the optional `ioredis` package) | `code/packages/store-websockets/package.json` (`peerDependenciesMeta`), `code/packages/store-websockets/src/server/horizontal-sync-handler/redis/{client,loader}.ts` | released in 5.12.0 |
| store-websockets:setup.adoc (backend dependencies, optional `ioredis`) | `code/packages/store-websockets/package.json` (`peerDependencies`, `peerDependenciesMeta`) | released in 5.12.0 |
| store-websockets:api-reference/server/weave-websockets-server.adoc (`horizontalSyncHandlerConfig` needs `ioredis`, no Redis connection or `ioredis` load without it) | `code/packages/store-websockets/src/server/websockets-server.ts`, `code/packages/store-websockets/src/server/horizontal-sync-handler/redis/{client,loader}.ts` | released in 5.12.0 |
| store-websockets:api-reference/server/weave-websockets-server.adoc (rooms load before the connection is accepted, 503 and retry when a load fails or `performUpgrade` rejects) | `code/packages/store-websockets/src/server/{websockets-server,websockets-utils}.ts` | released in 5.15.0 |
| store-websockets:api-reference/server/weave-websockets-server.adoc (`unloadIdleRooms`, `getRoomDocument`, persistence and room unloading, sync between instances on load) | `code/packages/store-websockets/src/server/{websockets-server,websockets-utils}.ts` | released in 5.16.0 |
| ROOT:index.adoc (home hero demo) | `docs/demos/src/demos/home-hero/*` (faux-UI demo, see `docs/demos/README.md`) | docs site only, not tied to a release |
| main:build/actions/rectangle-tool.adoc (demo) | `docs/demos/src/demos/rectangle-tool/*`; behavior shown follows `code/packages/sdk/src/actions/rectangle-tool/rectangle-tool.ts` | docs site only, not tied to a release |
| main:build/nodes/rectangle.adoc (demo) | `docs/demos/src/demos/rectangle-node/*`; behavior shown follows `code/packages/sdk/src/nodes/rectangle/` | docs site only, not tied to a release |
| main:build/plugins/users-presence.adoc (demo) | `docs/demos/src/demos/users-presence/*`; behavior shown follows `code/packages/sdk/src/plugins/users-presence/` | docs site only, not tied to a release |
| main:build/plugins/users-pointers.adoc (demo) | `docs/demos/src/demos/users-pointers/*`; behavior shown follows `code/packages/sdk/src/plugins/users-pointers/` | docs site only, not tied to a release |
| main:build/plugins/users-selector.adoc (demo) | `docs/demos/src/demos/users-selector/*`; behavior shown follows `code/packages/sdk/src/plugins/users-selection/` | docs site only, not tied to a release |
| main:build/plugins/connected-users.adoc (demo) | `docs/demos/src/demos/connected-users/*`; behavior shown follows `code/packages/sdk/src/plugins/connected-users/` | docs site only, not tied to a release |
| main:build/plugins/nodes-selection.adoc (demo) | `docs/demos/src/demos/nodes-selection/*`; behavior shown follows `code/packages/sdk/src/plugins/nodes-selection/` | docs site only, not tied to a release |
| main:build/plugins/nodes-multi-selection-feedback.adoc (demo) | `docs/demos/src/demos/nodes-multi-selection-feedback/*`; behavior shown follows `code/packages/sdk/src/plugins/nodes-multi-selection-feedback/` | docs site only, not tied to a release |
| main:build/plugins/nodes-snapping.adoc (demo) | `docs/demos/src/demos/nodes-snapping/*`; behavior shown follows `code/packages/sdk/src/plugins/nodes-snapping/` | docs site only, not tied to a release |
| main:build/plugins/context-menu.adoc (demo) | `docs/demos/src/demos/context-menu/*`; behavior shown follows `code/packages/sdk/src/plugins/context-menu/` | docs site only, not tied to a release |
| main:build/plugins/copy-paste-nodes.adoc (demo) | `docs/demos/src/demos/copy-paste-nodes/*`; behavior shown follows `code/packages/sdk/src/plugins/copy-paste-nodes/` | docs site only, not tied to a release |
| main:build/plugins/comments-renderer.adoc (demo) | `docs/demos/src/demos/comments-renderer/*`; behavior shown follows `code/packages/sdk/src/plugins/comments-renderer/` | docs site only, not tied to a release |
| main:build/plugins/stage-panning.adoc (demo) | `docs/demos/src/demos/stage-panning/*`; behavior shown follows `code/packages/sdk/src/plugins/stage-panning/` | docs site only, not tied to a release |
| main:build/plugins/stage-zoom.adoc (demo) | `docs/demos/src/demos/stage-zoom/*`; behavior shown follows `code/packages/sdk/src/plugins/stage-zoom/` | docs site only, not tied to a release |
| main:build/plugins/stage-resize.adoc (demo) | `docs/demos/src/demos/stage-resize/*`; behavior shown follows `code/packages/sdk/src/plugins/stage-resize/` | docs site only, not tied to a release |
| main:build/plugins/stage-grid.adoc (demo) | `docs/demos/src/demos/stage-grid/*`; behavior shown follows `code/packages/sdk/src/plugins/stage-grid/` | docs site only, not tied to a release |
| main:build/plugins/stage-minimap.adoc (demo) | `docs/demos/src/demos/stage-minimap/*`; behavior shown follows `code/packages/sdk/src/plugins/stage-minimap/` | docs site only, not tied to a release |
| main:build/plugins/stage-keyboard-move.adoc (demo) | `docs/demos/src/demos/stage-keyboard-move/*`; behavior shown follows `code/packages/sdk/src/plugins/stage-keyboard-move/` | docs site only, not tied to a release |
| main:build/plugins/stage-drop-area.adoc (demo) | `docs/demos/src/demos/stage-drop-area/*`; behavior shown follows `code/packages/sdk/src/plugins/stage-drop-area/` | docs site only, not tied to a release |
| main:build/stores/websockets-store.adoc (demo) | `docs/demos/src/demos/websockets-store/*`; behavior shown follows `code/packages/store-websockets/` | docs site only, not tied to a release |
| main:build/stores/azure-web-pubsub-store.adoc (demo) | `docs/demos/src/demos/azure-web-pubsub-store/*`; behavior shown follows `code/packages/store-azure-web-pubsub/` | docs site only, not tied to a release |
| main:build/stores/standalone-store.adoc (demo) | `docs/demos/src/demos/standalone-store/*`; behavior shown follows `code/packages/store-standalone/` | docs site only, not tied to a release |
| main:build/stores/index.adoc (demo) | `docs/demos/src/demos/stores-index/*`; behavior shown follows `code/packages/store-websockets/`, `code/packages/store-azure-web-pubsub/`, `code/packages/store-standalone/` | docs site only, not tied to a release |
| main:build/actions/move-tool.adoc (demo) | `docs/demos/src/demos/move-tool/*`; behavior shown follows `code/packages/sdk/src/actions/move-tool/move-tool.ts` | docs site only, not tied to a release |
| main:build/actions/selection-tool.adoc (demo) | `docs/demos/src/demos/selection-tool/*`; behavior shown follows `code/packages/sdk/src/actions/selection-tool/selection-tool.ts` | docs site only, not tied to a release |
| main:build/actions/align-nodes-tool.adoc (demo) | `docs/demos/src/demos/align-nodes-tool/*`; behavior shown follows `code/packages/sdk/src/actions/align-nodes-tool/align-nodes-tool.ts`, `code/packages/sdk/src/managers/arrange.ts` | docs site only, not tied to a release |
| main:build/actions/distribute-nodes-tool.adoc (demo) | `docs/demos/src/demos/distribute-nodes-tool/*`; behavior shown follows `code/packages/sdk/src/actions/distribute-nodes-tool/` | docs site only, not tied to a release |
| main:build/actions/match-size-nodes-tool.adoc (demo) | `docs/demos/src/demos/match-size-nodes-tool/*`; behavior shown follows `code/packages/sdk/src/actions/match-size-nodes-tool/` | docs site only, not tied to a release |
| main:build/actions/fit-to-screen-tool.adoc (demo) | `docs/demos/src/demos/fit-to-screen-tool/*`; behavior shown follows `code/packages/sdk/src/actions/fit-to-screen-tool/fit-to-screen-tool.ts` | docs site only, not tied to a release |
| main:build/actions/fit-to-selection-tool.adoc (demo) | `docs/demos/src/demos/fit-to-selection-tool/*`; behavior shown follows `code/packages/sdk/src/actions/fit-to-selection-tool/fit-to-selection-tool.ts` | docs site only, not tied to a release |
| main:build/actions/zoom-in-tool.adoc (demo) | `docs/demos/src/demos/zoom-in-tool/*`; behavior shown follows `code/packages/sdk/src/actions/zoom-in-tool/zoom-in-tool.ts` | docs site only, not tied to a release |
| main:build/actions/zoom-out-tool.adoc (demo) | `docs/demos/src/demos/zoom-out-tool/*`; behavior shown follows `code/packages/sdk/src/actions/zoom-out-tool/zoom-out-tool.ts` | docs site only, not tied to a release |
| main:build/actions/export-node-tool.adoc (demo) | `docs/demos/src/demos/export-node-tool/*`; behavior shown follows `code/packages/sdk/src/actions/export-nodes-tool/export-nodes-tool.ts` | docs site only, not tied to a release |
| main:build/actions/export-stage-tool.adoc (demo) | `docs/demos/src/demos/export-stage-tool/*`; behavior shown follows `code/packages/sdk/src/actions/export-stage-tool/export-stage-tool.ts` | docs site only, not tied to a release |
| main:build/actions/brush-tool.adoc (demo) | `docs/demos/src/demos/brush-tool/*`; behavior shown follows `code/packages/sdk/src/actions/brush-tool/` | docs site only, not tied to a release |
| main:build/actions/pen-tool.adoc (demo) | `docs/demos/src/demos/pen-tool/*`; behavior shown follows `code/packages/sdk/src/actions/pen-tool/pen-tool.ts` | docs site only, not tied to a release |
| main:build/actions/eraser-tool.adoc (demo) | `docs/demos/src/demos/eraser-tool/*`; behavior shown follows `code/packages/sdk/src/actions/eraser-tool/eraser-tool.ts` | docs site only, not tied to a release |
| main:build/nodes/stroke.adoc (demo) | `docs/demos/src/demos/stroke/*`; behavior shown follows `code/packages/sdk/src/nodes/stroke/` | docs site only, not tied to a release |
| main:build/nodes/stroke-single.adoc (demo) | `docs/demos/src/demos/stroke-single/*`; behavior shown follows `code/packages/sdk/src/nodes/stroke-single/` | docs site only, not tied to a release |
| main:build/actions/stroke-tool.adoc (demo) | `docs/demos/src/demos/stroke-tool/*`; behavior shown follows `code/packages/sdk/src/actions/stroke-tool/stroke-tool.ts` | docs site only, not tied to a release |
| main:build/nodes/frame.adoc (demo) | `docs/demos/src/demos/frame/*`; behavior shown follows `code/packages/sdk/src/nodes/frame/` | docs site only, not tied to a release |
| main:build/actions/frame-tool.adoc (demo) | `docs/demos/src/demos/frame-tool/*`; behavior shown follows `code/packages/sdk/src/actions/frame-tool/frame-tool.ts` | docs site only, not tied to a release |
| main:build/nodes/sticky-note.adoc (demo) | `docs/demos/src/demos/sticky-note/*`; behavior shown follows `code/packages/sdk/src/nodes/sticky-note/` | docs site only, not tied to a release |
| main:build/actions/sticky-note-tool.adoc (demo) | `docs/demos/src/demos/sticky-note-tool/*`; behavior shown follows `code/packages/sdk/src/actions/sticky-note-tool/sticky-note-tool.ts` | docs site only, not tied to a release |
| main:build/nodes/group.adoc (demo) | `docs/demos/src/demos/group/*`; behavior shown follows `code/packages/sdk/src/nodes/group/` | docs site only, not tied to a release |
| main:build/nodes/comment.adoc (demo) | `docs/demos/src/demos/comment/*`; behavior shown follows `code/packages/sdk/src/nodes/comment/` | docs site only, not tied to a release |
| main:build/actions/comment-tool.adoc (demo) | `docs/demos/src/demos/comment-tool/*`; behavior shown follows `code/packages/sdk/src/actions/comment-tool/comment-tool.ts` | docs site only, not tied to a release |
| main:build/nodes/image.adoc (demo) | `docs/demos/src/demos/image/*`; behavior shown follows `code/packages/sdk/src/nodes/image/` | docs site only, not tied to a release |
| main:build/actions/image-tool.adoc (demo) | `docs/demos/src/demos/image-tool/*`; behavior shown follows `code/packages/sdk/src/actions/image-tool/image-tool.ts` | docs site only, not tied to a release |
| main:build/actions/images-tool.adoc (demo) | `docs/demos/src/demos/images-tool/*`; behavior shown follows `code/packages/sdk/src/actions/images-tool/images-tool.ts` | docs site only, not tied to a release |
| main:build/nodes/video.adoc (demo) | `docs/demos/src/demos/video/*`; behavior shown follows `code/packages/sdk/src/nodes/video/` | docs site only, not tied to a release |
| main:build/actions/video-tool.adoc (demo) | `docs/demos/src/demos/video-tool/*`; behavior shown follows `code/packages/sdk/src/actions/video-tool/video-tool.ts` | docs site only, not tied to a release |
| main:build/nodes/text.adoc (demo) | `docs/demos/src/demos/text/*`; behavior shown follows `code/packages/sdk/src/nodes/text/` | docs site only, not tied to a release |
| main:build/actions/text-tool.adoc (demo) | `docs/demos/src/demos/text-tool/*`; behavior shown follows `code/packages/sdk/src/actions/text-tool/text-tool.ts` | docs site only, not tied to a release |
| main:build/nodes/text-v2.adoc (demo) | `docs/demos/src/demos/text-v2/*`; behavior shown follows `code/packages/sdk/src/nodes/text-v2/` | docs site only, not tied to a release |
| main:build/nodes/line.adoc (demo) | `docs/demos/src/demos/line/*`; behavior shown follows `code/packages/sdk/src/nodes/line/` | docs site only, not tied to a release |
| main:build/actions/line-tool.adoc (demo) | `docs/demos/src/demos/line-tool/*`; behavior shown follows `code/packages/sdk/src/actions/line-tool/line-tool.ts` | docs site only, not tied to a release |
| main:build/nodes/arrow.adoc (demo) | `docs/demos/src/demos/arrow/*`; behavior shown follows `code/packages/sdk/src/nodes/arrow/` | docs site only, not tied to a release |
| main:build/actions/arrow-tool.adoc (demo) | `docs/demos/src/demos/arrow-tool/*`; behavior shown follows `code/packages/sdk/src/actions/arrow-tool/arrow-tool.ts` | docs site only, not tied to a release |
| main:build/nodes/connector.adoc (demo) | `docs/demos/src/demos/connector/*`; behavior shown follows `code/packages/sdk/src/nodes/connector/` | docs site only, not tied to a release |
| main:build/actions/connector-tool.adoc (demo) | `docs/demos/src/demos/connector-tool/*`; behavior shown follows `code/packages/sdk/src/actions/connector-tool/connector-tool.ts` | docs site only, not tied to a release |
| main:build/nodes/measure.adoc (demo) | `docs/demos/src/demos/measure/*`; behavior shown follows `code/packages/sdk/src/nodes/measure/` | docs site only, not tied to a release |
| main:build/actions/measure-tool.adoc (demo) | `docs/demos/src/demos/measure-tool/*`; behavior shown follows `code/packages/sdk/src/actions/measure-tool/measure-tool.ts` | docs site only, not tied to a release |
| main:build/nodes/ellipse.adoc (demo) | `docs/demos/src/demos/ellipse/*`; behavior shown follows `code/packages/sdk/src/nodes/ellipse/` | docs site only, not tied to a release |
| main:build/nodes/polygon.adoc (demo) | `docs/demos/src/demos/polygon/*`; behavior shown follows `code/packages/sdk/src/nodes/polygon/` | docs site only, not tied to a release |
| main:build/nodes/regular-polygon.adoc (demo) | `docs/demos/src/demos/regular-polygon/*`; behavior shown follows `code/packages/sdk/src/nodes/regular-polygon/` | docs site only, not tied to a release |
| main:build/nodes/star.adoc (demo) | `docs/demos/src/demos/star/*`; behavior shown follows `code/packages/sdk/src/nodes/star/` | docs site only, not tied to a release |
| main:build/actions/star-tool.adoc (demo) | `docs/demos/src/demos/star-tool/*`; behavior shown follows `code/packages/sdk/src/actions/star-tool/star-tool.ts` | docs site only, not tied to a release |
| main:build/actions/ellipse-tool.adoc (demo) | `docs/demos/src/demos/ellipse-tool/*`; behavior shown follows `code/packages/sdk/src/actions/ellipse-tool/ellipse-tool.ts` | docs site only, not tied to a release |
| main:build/actions/polygon-tool.adoc (demo) | `docs/demos/src/demos/polygon-tool/*`; behavior shown follows `code/packages/sdk/src/actions/polygon-tool/polygon-tool.ts` | docs site only, not tied to a release |
| main:build/actions/regular-polygon-tool.adoc (demo) | `docs/demos/src/demos/regular-polygon-tool/*`; behavior shown follows `code/packages/sdk/src/actions/regular-polygon-tool/regular-polygon-tool.ts` | docs site only, not tied to a release |
| main:build/best-practices.adoc | `code/packages/sdk/src/weave.ts`, `code/packages/sdk/src/nodes/text/constants.ts`, `code/packages/store-standalone/src/store-standalone.ts` | released in 5.13.0 |
| main:build/actions/index.adoc (what each action needs registered), main:build/actions/brush-tool.adoc and stroke-eraser-tool.adoc (dependencies) | `code/packages/sdk/src/actions/*/` (the `getNodeHandler` and `getPlugin` calls of each action) | released in 5.13.0 |
| main:build/stores/standalone-store.adoc and main:build/stores/index.adoc (browser use, choosing a store), store-standalone setup and API pages | `code/packages/store-standalone/src/{store-standalone,index.client,types}.ts` | released in 5.13.0 |
| main:weave-docs-mcp.adoc | `code/packages/weave-mcp/src/*`, `code/packages/weave-mcp/README.md` | released in 5.13.0 |
| main:use-with-ai.adoc | `code/packages/weave-mcp/src/*`, `skills/*`, `docs/package.json` (docouture agent artifacts) | released in 5.13.0 (polished, channel table and shared AGENTS.md block: released in 5.14.0) |
| main:skills.adoc (split from use-with-ai.adoc) | `skills/*` | released in 5.14.0 |
| main:quickstart.adoc (AI quickstart) | `docs/src/modules/main/examples/quickstart/*`, `skills/weave-quickstart/*`, `.github/scripts/check-quickstart.mjs` | released in 5.13.0 |
| showcase pointers (main:quickstart.adoc, main:build/index.adoc, main:build/stores/index.adoc, main:build/stores/websockets-store.adoc, main:build/server-side-rendering.adoc, ROOT:index.adoc) | manual: links to the `weavejs-frontend` and `weavejs-backend` showcase repositories, which replaced the removed `create-weave-*-app` generators | released in 5.14.0 |
| main:add-to-existing-app.adoc | `docs/src/modules/main/examples/quickstart/*`, `code/packages/sdk/src/weave.ts`, `code/packages/store-standalone/src/store-standalone.ts` | released in 5.14.0 |
| main:weave-docs-mcp.adoc and main:quickstart.adoc (Docs MCP setup tabs, shared partial `weave-docs-mcp-setup.adoc`) | `code/packages/weave-mcp/README.md`, `code/packages/weave-mcp/src/*` | released in 5.14.0 |
| main:build/actions/align-nodes-tool.adoc (what moves, measuring, undo, `canAlignSelectedNodes`) | `code/packages/sdk/src/actions/align-nodes-tool/*`, `code/packages/sdk/src/managers/arrange.ts`, `code/packages/sdk/src/utils/arrange.ts` | released in 5.17.0 |
| sdk:api-reference/actions/align-nodes-tool.adoc (optional params, `canAlignSelectedNodes`) | `code/packages/sdk/src/actions/align-nodes-tool/{align-nodes-tool,types}.ts` | released in 5.17.0 |
| sdk:api-reference/nodes/comment.adoc (author image, `getUserImage`, `crossOrigin`) | `code/packages/sdk/src/nodes/comment/{types,constants,comment}.ts` | released in 5.14.0 |
| main:build/nodes/comment.adoc (author image) | `code/packages/sdk/src/nodes/comment/{types,constants,comment}.ts` | released in 5.14.0 |
| main:build/actions/frame-tool.adoc (single-click creation, selection, `onAddedFrame` payload) | `code/packages/sdk/src/actions/frame-tool/{frame-tool,types}.ts` | released in 5.14.0 |
| sdk:api-reference/actions/frame-tool.adoc (single-click creation, Events: `onAddingFrame`, `onAddedFrame`) | `code/packages/sdk/src/actions/frame-tool/{frame-tool,types}.ts`, `code/packages/sdk/src/nodes/frame/frame.ts` | released in 5.14.0 |
| main:build/nodes/frame.adoc (title: full single line, `titleSizing`) | `code/packages/sdk/src/nodes/frame/{frame,title-layout,hit-region,types,constants}.ts` | released in 5.14.0 |
| sdk:api-reference/nodes/frame.adoc (`titleSizing`, `titleMargin`) | `code/packages/sdk/src/nodes/frame/{frame,title-layout,hit-region,types,constants}.ts` | released in 5.14.0 |
| main:build/plugins/copy-paste-nodes.adoc and sdk:api-reference/plugins/copy-paste-nodes.adoc (paste at a point, `paddingOnPaste` scope, `fitOnPaste`, `paste` options) | `code/packages/sdk/src/plugins/copy-paste-nodes/{copy-paste-nodes,types,constants}.ts` | released in 5.14.0 |
| main:build/plugins/copy-paste-nodes.adoc and sdk:api-reference/plugins/copy-paste-nodes.adoc (keyboard copy and paste without clipboard permission, `onPasteExternal` `text` and `files`, error causes `ClipboardAccessBlocked` and `ClipboardApiUnavailable`) | `code/packages/sdk/src/plugins/copy-paste-nodes/{copy-paste-nodes,clipboard,types,constants}.ts` | released in 5.15.0 |
| sdk:api-reference/plugins/stage-zoom.adoc and sdk:api-reference/actions/fit-to-selection-tool.adoc (`onlyIfNeeded`: smart zoom leaves the camera when the nodes are visible) | `code/packages/sdk/src/plugins/stage-zoom/stage-zoom.ts` (`fitToElements`) | released in 5.14.0 |
| sdk:api-reference/actions/image-tool.adoc, images-tool.adoc and video-tool.adoc (`position` is in stage coordinates without a `container`, local with one) | `code/packages/sdk/src/actions/shared/stage-point.ts`, `code/packages/sdk/src/actions/{image-tool,images-tool,video-tool}/*.ts` | released in 5.14.0 |
| main:build/nodes/image.adoc (replace the image) | `code/packages/sdk/src/nodes/image/{image,crop}.ts` (`onUpdate`, `reloadChangedImage`, `preloadImage`) | released in 5.14.0 |
| sdk:api-reference/nodes/image.adoc (changing `imageURL`) | `code/packages/sdk/src/nodes/image/{image,crop}.ts` (`onUpdate`, `reloadChangedImage`, `preloadImage`) | released in 5.14.0 |
| sdk:api-reference/plugins/stage-panning.adoc (`performance.lowResolutionWhileMoving`, `edgePan` config, `isPanning()`, `onPanStart`, `onPanEnd`, one stage update per frame, pointer capture) | `code/packages/sdk/src/plugins/stage-panning/{stage-panning,constants,types}.ts`, `code/packages/sdk/src/utils/stage-motion.ts` | released in 5.14.0 |
| sdk:api-reference/plugins/stage-zoom.adoc (`zoomInertia.enabled`, wheel zoom proportional to the wheel movement, new `mouseWheelStep` and `trackpadStep` defaults, `performance.*`) | `code/packages/sdk/src/plugins/stage-zoom/{stage-zoom,constants,types}.ts`, `code/packages/sdk/src/utils/stage-motion.ts` | released in 5.14.0 |
| sdk:api-reference/nodes/image.adoc (`performance.downscale`, downscaled drawing) | `code/packages/sdk/src/nodes/image/{lod,image,types,constants}.ts` | released in 5.14.0 |
| sdk:api-reference/nodes/image.adoc (`onImageDisplayReady`, bitmaps made in Web Workers) | `code/packages/sdk/src/nodes/image/{image,lod,bitmap-worker,types}.ts` | released in 5.14.0 |
| sdk:api-reference/nodes/layer.adoc (`performance.viewportCulling`) | `code/packages/sdk/src/nodes/layer/{layer,constants,types}.ts`, `code/packages/sdk/src/utils/viewport-culling.ts` | released in 5.14.0 |
| sdk:api-reference/nodes/image.adoc (fallback loaded once, `weaveLowQualityRender`) | `code/packages/sdk/src/nodes/image/{image,lod}.ts`, `code/packages/sdk/src/constants.ts`, `code/packages/sdk/src/plugins/stage-minimap/stage-minimap.ts` | released in 5.14.0 |
| main:build/nodes/frame.adoc (renaming a frame: `titleEdit`, double-click on the title, `triggerTitleEdit`, events) | `code/packages/sdk/src/nodes/frame/{frame,title-editor,types,constants}.ts` | released in 5.14.0 |
| sdk:api-reference/nodes/frame.adoc (`titleEdit.enabled`, `triggerTitleEdit`, title editor, `onFrameTitleEditStart`, `onFrameTitleEditEnd`) | `code/packages/sdk/src/nodes/frame/{frame,title-editor,types,constants}.ts` | released in 5.14.0 |
| main:build/actions/frame-tool.adoc (`editTitleOnCreate`) | `code/packages/sdk/src/actions/frame-tool/{frame-tool,types}.ts` | released in 5.14.0 |
| sdk:api-reference/actions/frame-tool.adoc (`editTitleOnCreate`) | `code/packages/sdk/src/actions/frame-tool/{frame-tool,types}.ts` | released in 5.14.0 |
| sdk:api-reference/nodes/node.adoc (`prepareForCapture`), sdk:api-reference/nodes/frame.adoc (titles in exports), sdk:api-reference/nodes/image.adoc (clones without originals) | `code/packages/sdk/src/utils/capture.ts`, `code/packages/sdk/src/managers/export/export.ts`, `code/packages/sdk/src/nodes/image/lod.ts` | released in 5.15.0 |
| sdk:api-reference/weave/index.adoc (`exportThumbnail`, `onDocumentSettled`, `documentSettled`), sdk:api-reference/nodes/node.adoc (`getCaptureStatus`) | `code/packages/sdk/src/managers/export/{thumbnail,types}.ts`, `code/packages/sdk/src/managers/document-settled.ts`, `code/packages/sdk/src/stores/store.ts` | released in 5.15.0 |
| sdk:api-reference/nodes/image.adoc (real image loads right after the stored fallback) | `code/packages/sdk/src/nodes/image/image.ts` (`handleImageLoaded`) | released in 5.15.0 |
| sdk:api-reference/actions/image-tool.adoc and images-tool.adoc (`thumbnail` per image on drag and drop) | `code/packages/sdk/src/actions/{image-tool,images-tool}/*`, `code/packages/sdk/src/nodes/image/image.ts` (`addImageThumbnail`) | released in 5.15.0 |
| main:build/nodes/image.adoc (loading effects) | `code/packages/sdk/src/nodes/image/{loading,image,types,constants}.ts` | released in 5.16.0 |
| sdk:api-reference/nodes/image.adoc (`style.loading`, loading effects) | `code/packages/sdk/src/nodes/image/{loading,image,types,constants}.ts` | released in 5.16.0 |
| main:build/nodes/image.adoc (loading effects demo) | `docs/demos/src/demos/image-loading/*`; behavior shown follows `code/packages/sdk/src/nodes/image/loading.ts` | docs site only, not tied to a release |
| main:build/actions/align-nodes-tool.adoc and sdk:api-reference/actions/align-nodes-tool.adoc (references, across frames, align by id, `moveAs`) | `code/packages/sdk/src/managers/arrange.ts`, `code/packages/sdk/src/actions/align-nodes-tool/*` | released in 5.18.0 |
| main:build/actions/align-nodes-tool.adoc and sdk:api-reference/weave/index.adoc (`previewAlignNodes`) | `code/packages/sdk/src/managers/arrange.ts`, `code/packages/sdk/src/weave.ts` | released in 5.18.0 |
| main:build/actions/distribute-nodes-tool.adoc, sdk:api-reference/actions/distribute-nodes-tool.adoc and sdk:api-reference/weave/index.adoc (`distributeNodes`) | `code/packages/sdk/src/actions/distribute-nodes-tool/*`, `code/packages/sdk/src/managers/arrange.ts`, `code/packages/sdk/src/utils/arrange.ts` | released in 5.18.0 |
| main:build/actions/match-size-nodes-tool.adoc, sdk:api-reference/actions/match-size-nodes-tool.adoc and sdk:api-reference/weave/index.adoc (`matchSizeNodes`) | `code/packages/sdk/src/actions/match-size-nodes-tool/*`, `code/packages/sdk/src/managers/arrange-size.ts`, the `getResizedProps` of each node | released in 5.18.0 |
| main:build/actions/arrange-nodes-tool.adoc, sdk:api-reference/actions/arrange-nodes-tool.adoc and sdk:api-reference/weave/index.adoc (`arrangeNodes`) | `code/packages/sdk/src/actions/arrange-nodes-tool/*`, `code/packages/sdk/src/managers/arrange-layout.ts`, `code/packages/sdk/src/utils/arrange.ts` | released in 5.18.0 |
| sdk:api-reference/nodes/node.adoc (`canBeArranged`) | `code/packages/sdk/src/nodes/node.ts`, `code/packages/sdk/src/managers/arrange.ts` | released in 5.18.0 |
| sdk:api-reference/arrange-geometry.adoc and main:build/keyboard-shortcuts.adoc | `code/packages/sdk/src/utils/arrange.ts`, `code/packages/sdk/src/index.common.ts` | released in 5.18.0 |
| sdk:api-reference/weave/index.adoc (`alignNodes`, `canAlignNodes`, `onNodesArranged`) | `code/packages/sdk/src/weave.ts`, `code/packages/sdk/src/managers/arrange.ts` | released in 5.18.0 |
| sdk:api-reference/plugins/nodes-selection.adoc (`onNodesChange` for selections set from code) | `code/packages/sdk/src/plugins/nodes-selection/nodes-selection.ts` | released in 5.18.0 |
| main:release-notes/5.18.0.adoc | hand-written from issues #1324, #1339, #1430, #1431, #1441, #1443, #1447, #1453, #1456, #1457, #1466, #1428, #1476, #1484, #1485, #1487, #1489, #1490, #1491, #1492, #1496 and #1498 (issues of distribute, match size and align: #1451, #1466 and #1440) | released in 5.18.0 |
| main:build/actions/measure-tool.adoc and sdk:api-reference/actions/measure-tool.adoc (`horizontal` and `vertical`, `Alt`, preview) | `code/packages/sdk/src/actions/measure-tool/{measure-tool,types}.ts` | released in 5.18.0 |
| main:build/actions/measure-tool.adoc and sdk:api-reference/nodes/measure.adoc (tight separation) | `code/packages/sdk/src/nodes/measure/{geometry,measure}.ts` | released in 5.18.0 |
| sdk:api-reference/plugins/nodes-snapping.adoc and main:build/plugins/stage-rulers.adoc (lock of the custom guides, its events) | `code/packages/sdk/src/plugins/nodes-snapping/{nodes-snapping,nodes-snapping.custom-guides,nodes-snapping.locked-guides,types}.ts` | released in 5.18.0 |
| main:build/plugins/stage-grid.adoc and sdk:api-reference/plugins/stage-grid.adoc (types, themes, spacing modes, runtime methods, `onStageGridChange`, `gridLayer`) | `code/packages/sdk/src/plugins/stage-grid/{stage-grid,draw,constants,types}.ts` | released in 5.18.0 |
| main:release-notes/5.17.0.adoc | hand-written from issues #1322, #1339, #1418, #1421 and #1422 | released in 5.17.0 |
| main:build/plugins/stage-rulers.adoc | `code/packages/sdk/src/plugins/stage-rulers/*` | released in 5.18.0 |
| sdk:api-reference/plugins/stage-rulers.adoc | `code/packages/sdk/src/plugins/stage-rulers/{constants,types,stage-rulers}.ts` | released in 5.18.0 |
| main:build/plugins/stage-rulers.adoc (demo) | `docs/demos/src/demos/stage-rulers/*`; behavior shown follows `code/packages/sdk/src/plugins/stage-rulers/` | docs site only, not tied to a release |
| sdk:api-reference/weave/index.adoc (`exportNodes` / `exportArea` return formats, rejection, area in container pixels) | `code/packages/sdk/src/weave.ts`, `code/packages/sdk/src/managers/export/export.ts` | released in 5.18.0 |
| main:build/plugins/stage-rulers.adoc (guides from the rulers, linked visibility) | `code/packages/sdk/src/plugins/stage-rulers/{guides,gestures,stage-rulers}.ts` | released in 5.18.0 |
| sdk:api-reference/plugins/stage-rulers.adoc (`linkGuidesVisibility`, pins, tag and delete cue styles) | `code/packages/sdk/src/plugins/stage-rulers/{constants,types,guides}.ts` | released in 5.18.0 |
| main:build/plugins/stage-rulers.adoc and sdk:api-reference/plugins/stage-rulers.adoc (`Alt`-drag to duplicate, lit mark, `pins.custom.snapped`) | `code/packages/sdk/src/plugins/stage-rulers/{guides,draw,types}.ts` | released in 5.18.0 |
| sdk:api-reference/plugins/nodes-snapping.adoc (`getSnappedGuides`, `onSnappedGuidesChange`, `setDuplicateOnAltDrag`) | `code/packages/sdk/src/plugins/nodes-snapping/{nodes-snapping,nodes-snapping.guides,nodes-snapping.custom-guides}.ts` | released in 5.18.0 |
| sdk:api-reference/plugins/nodes-snapping.adoc (guides left out of captures, `setCustomGuidesVisible`, `setDeleteOnDrop`) | `code/packages/sdk/src/plugins/nodes-snapping/{nodes-snapping,nodes-snapping.custom-guides}.ts` | released in 5.18.0 |
| main:release-notes/5.16.0.adoc | hand-written from PRs #1370, #1409, #1411, #1412, #1413 and #1415 | released in 5.16.0 |
| main:release-notes/5.15.0.adoc | `code/CHANGELOG.md` (`[5.15.0]` section), hand-written from its PRs | released in 5.15.0 |
| main:build/actions/measure-tool.adoc and sdk:api-reference/actions/measure-tool.adoc (snapping, `Shift` and `Cmd`/`Ctrl`, `three-click` mode) | `code/packages/sdk/src/actions/measure-tool/{measure-tool,types,constants}.ts`, `code/packages/sdk/src/nodes/measure/{snapping,snap-session}.ts` | released in 5.17.0 |
| main:build/nodes/measure.adoc and sdk:api-reference/nodes/measure.adoc (editing handles, measures and frames, `interaction` config) | `code/packages/sdk/src/nodes/measure/{measure,geometry,types,constants}.ts` | released in 5.17.0 |
| sdk:api-reference/nodes/node.adoc (`getSnapPoints`) | `code/packages/sdk/src/nodes/node.ts`, `code/packages/sdk/src/nodes/{frame/frame,connector/connector,measure/measure}.ts` | released in 5.17.0 |
| sdk:api-reference/plugins/nodes-snapping.adoc (`getPointSnapGuides`, `showPointSnapGuides`) | `code/packages/sdk/src/plugins/nodes-snapping/{nodes-snapping,types}.ts` | released in 5.17.0 |
| main:release-notes/5.14.0.adoc | `code/CHANGELOG.md` (the `[5.14.0]` section is generated at release time), hand-written from PRs #1336, #1352, #1353, #1354, #1355, #1361 and #1362 | released in 5.14.0 |
| sdk:api-reference/nodes/image.adoc (image adjustments: `applyImageAdjustments`, `isNeutralImageAdjustments`, `WeaveImageAdjustments`, values and recolour) | `code/packages/sdk/src/nodes/image/adjustments/{kernel,types,constants}.ts`, `code/packages/sdk/src/index.common.ts` | released in 5.15.0 |
| sdk:api-reference/nodes/image.adoc (adjustment props `adjustments`, `originalImageId`, `originalImageURL`, reset, `image-adjust` lock kept while moving) | `code/packages/sdk/src/nodes/image/{image,types,constants}.ts`, `code/packages/sdk/src/nodes/image/adjustments/schema.ts`, `code/packages/sdk/src/nodes/node.ts` (`releaseOwnMutexLock`) | released in 5.15.0 |
| main:build/nodes/image.adoc (adjust an image: apply, edit again and reset, exports), sdk:api-reference/nodes/image.adoc (`renderAdjustedImage`, `adjustments.maxPixels`, errors) | `code/packages/sdk/src/nodes/image/image.ts` (`renderAdjustedImage`), `code/packages/sdk/src/nodes/image/adjustments/{adjuster,pipeline,worker-source}.ts`, `code/packages/sdk/src/nodes/image/bitmap-worker.ts` | released in 5.15.0 |
| main:build/nodes/image.adoc (preview while the user adjusts), sdk:api-reference/nodes/image.adoc (`previewAdjustments`, `adjustments.previewMaxSide`, lifetime of the preview) | `code/packages/sdk/src/nodes/image/image.ts` (`previewAdjustments`), `code/packages/sdk/src/nodes/image/adjustments/{preview,worker-source,pipeline}.ts`, `code/packages/sdk/src/nodes/image/lod.ts` | released in 5.15.0 |
| sdk:api-reference/nodes/image.adoc and main:build/nodes/image.adoc (`canAdjust`, `areImageAdjustmentsEqual`) | `code/packages/sdk/src/nodes/image/image.ts` (`canAdjust`), `code/packages/sdk/src/nodes/image/adjustments/{kernel,adjuster,pipeline,worker-source}.ts` | released in 5.15.0 |
| sdk:api-reference/weave/index.adoc (`acquireNodesLock`, `setNodesBusy`, `isNodeBusy`, `onNodesBusyChange`) | `code/packages/sdk/src/managers/mutex/{mutex,types}.ts`, `code/packages/sdk/src/utils/{busy,end-interactions}.ts`, `code/packages/sdk/src/weave.ts` | released in 5.15.0 |
| main:build/stores/azure-web-pubsub-store.adoc (server disconnections), store-azure-web-pubsub:api-reference/server/weave-azure-web-pubsub-server.adoc (`syncHostConfig` heartbeat and resync) | `code/packages/store-azure-web-pubsub/src/{client,constants}.ts`, `code/packages/store-azure-web-pubsub/src/server/{azure-web-pubsub-host,azure-web-pubsub-sync-handler}.ts` | released in 5.15.0 |
| store-websockets:api-reference/client/weave-store-websockets.adoc and store-azure-web-pubsub:api-reference/client/weave-store-azure-web-pubsub.adoc (Initial room data: when it is applied, function only on an empty room) | `code/packages/store-websockets/src/store-websockets.ts`, `code/packages/store-azure-web-pubsub/src/{store-azure-web-pubsub,client}.ts` | released in 5.16.0 |
| store-azure-web-pubsub:api-reference/server/weave-azure-web-pubsub-server.adoc (`clientConnect`: one load per room shared by callers, rejection when it fails, waiting for an unload) | `code/packages/store-azure-web-pubsub/src/server/{azure-web-pubsub-host,azure-web-pubsub-sync-handler}.ts` | released in 5.16.0 |
| main:partials/initial-state-merge.adoc, included in the store-websockets and store-azure-web-pubsub server API pages, and the `initialRoomData` row of their client API pages | `code/packages/sdk/src/stores/{initial-state,default-initial-state}.ts`, `code/packages/store-websockets/src/server/websockets-utils.ts`, `code/packages/store-azure-web-pubsub/src/server/azure-web-pubsub-sync-handler.ts` | released in 5.16.0 |
| sdk:api-reference/plugins/nodes-snapping.adoc (persisted guides changed by several users, `persistence.enabled` default) | `code/packages/sdk/src/plugins/nodes-snapping/{nodes-snapping.custom-guides,nodes-snapping.guides-storage}.ts` | released in 5.17.0 |
| main:build/plugins/stage-minimap.adoc and sdk:api-reference/plugins/stage-minimap.adoc (navigation, content, refresh, sizing, `height`, `setSize`, `fitToContentPadding`) | `code/packages/sdk/src/plugins/stage-minimap/{stage-minimap,render,navigation,geometry,constants,types}.ts` | released in 5.18.0 |
| main:release-notes/5.1.0.adoc | `code/CHANGELOG.md` (`[5.1.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 5.1.0 |
| main:release-notes/5.3.0.adoc | `code/CHANGELOG.md` (`[5.3.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 5.3.0 |
| main:release-notes/5.4.0.adoc | `code/CHANGELOG.md` (`[5.4.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 5.4.0 |
| main:release-notes/5.6.0.adoc | `code/CHANGELOG.md` (`[5.6.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 5.6.0 |
| main:release-notes/5.7.0.adoc | `code/CHANGELOG.md` (`[5.7.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 5.7.0 |
| main:release-notes/5.8.0.adoc | `code/CHANGELOG.md` (`[5.8.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 5.8.0 |
| main:release-notes/5.9.0.adoc | `code/CHANGELOG.md` (`[5.9.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 5.9.0 |
| main:release-notes/1.3.0.adoc | `code/CHANGELOG.md` (`[1.3.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 1.3.0 |
| main:release-notes/2.2.0.adoc | `code/CHANGELOG.md` (`[2.2.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 2.2.0 |
| main:release-notes/2.3.0.adoc | `code/CHANGELOG.md` (`[2.3.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 2.3.0 |
| main:release-notes/2.4.0.adoc | `code/CHANGELOG.md` (`[2.4.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 2.4.0 |
| main:release-notes/2.5.0.adoc | `code/CHANGELOG.md` (`[2.5.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 2.5.0 |
| main:release-notes/2.7.0.adoc | `code/CHANGELOG.md` (`[2.7.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 2.7.0 |
| main:release-notes/2.9.0.adoc | `code/CHANGELOG.md` (`[2.9.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 2.9.0 |
| main:release-notes/2.10.0.adoc | `code/CHANGELOG.md` (`[2.10.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 2.10.0 |
| main:release-notes/2.11.0.adoc | `code/CHANGELOG.md` (`[2.11.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 2.11.0 |
| main:release-notes/2.12.0.adoc | `code/CHANGELOG.md` (`[2.12.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 2.12.0 |
| main:release-notes/2.13.0.adoc | `code/CHANGELOG.md` (`[2.13.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 2.13.0 |
| main:release-notes/2.14.0.adoc | `code/CHANGELOG.md` (`[2.14.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 2.14.0 |
| main:release-notes/2.15.0.adoc | `code/CHANGELOG.md` (`[2.15.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 2.15.0 |
| main:release-notes/2.17.0.adoc | `code/CHANGELOG.md` (`[2.17.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 2.17.0 |
| main:release-notes/2.18.0.adoc | `code/CHANGELOG.md` (`[2.18.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 2.18.0 |
| main:release-notes/2.19.0.adoc | `code/CHANGELOG.md` (`[2.19.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 2.19.0 |
| main:release-notes/2.20.0.adoc | `code/CHANGELOG.md` (`[2.20.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 2.20.0 |
| main:release-notes/2.21.0.adoc | `code/CHANGELOG.md` (`[2.21.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 2.21.0 |
| main:release-notes/2.22.0.adoc | `code/CHANGELOG.md` (`[2.22.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 2.22.0 |
| main:release-notes/2.23.0.adoc | `code/CHANGELOG.md` (`[2.23.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 2.23.0 |
| main:release-notes/3.1.0.adoc | `code/CHANGELOG.md` (`[3.1.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 3.1.0 |
| main:release-notes/3.2.0.adoc | `code/CHANGELOG.md` (`[3.2.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 3.2.0 |
| main:release-notes/3.3.0.adoc | `code/CHANGELOG.md` (`[3.3.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 3.3.0 |
| main:release-notes/3.4.0.adoc | `code/CHANGELOG.md` (`[3.4.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 3.4.0 |
| main:release-notes/3.6.0.adoc | `code/CHANGELOG.md` (`[3.6.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 3.6.0 |
| main:release-notes/3.7.0.adoc | `code/CHANGELOG.md` (`[3.7.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 3.7.0 |
| main:release-notes/3.8.0.adoc | `code/CHANGELOG.md` (`[3.8.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 3.8.0 |
| main:release-notes/3.9.0.adoc | `code/CHANGELOG.md` (`[3.9.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 3.9.0 |
| main:release-notes/5.1.1.adoc | `code/CHANGELOG.md` (`[5.1.1]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 5.1.1 |
| main:release-notes/5.1.2.adoc | `code/CHANGELOG.md` (`[5.1.2]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 5.1.2 |
| main:release-notes/5.1.3.adoc | `code/CHANGELOG.md` (`[5.1.3]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 5.1.3 |
| main:release-notes/5.1.4.adoc | `code/CHANGELOG.md` (`[5.1.4]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 5.1.4 |
| main:release-notes/5.1.5.adoc | `code/CHANGELOG.md` (`[5.1.5]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 5.1.5 |
| main:release-notes/5.2.1.adoc | `code/CHANGELOG.md` (`[5.2.1]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 5.2.1 |
| main:release-notes/5.2.2.adoc | `code/CHANGELOG.md` (`[5.2.2]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 5.2.2 |
| main:release-notes/5.4.1.adoc | `code/CHANGELOG.md` (`[5.4.1]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 5.4.1 |
| main:release-notes/5.7.1.adoc | `code/CHANGELOG.md` (`[5.7.1]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 5.7.1 |
| main:release-notes/5.13.1.adoc | `code/CHANGELOG.md` (`[5.13.1]` section), hand-written from issue #1337 | released in 5.13.1 |
| main:release-notes/5.13.0.adoc | `code/CHANGELOG.md` (`[5.13.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 5.13.0 |
| main:release-notes/5.12.0.adoc | `code/CHANGELOG.md` (`[5.12.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 5.12.0 |
| main:release-notes/5.11.0.adoc | `code/CHANGELOG.md` (`[5.11.0]` section), seeded with `.github/scripts/release-notes-seed.mjs`; drafted by hand from PRs #1314 and #1315 | released in 5.11.0 |
| main:release-notes/5.10.0.adoc | `code/CHANGELOG.md` (`[5.10.0]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 5.10.0 |
| main:release-notes/4.1.1.adoc | `code/CHANGELOG.md` (`[4.1.1]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 4.1.1 |
| main:release-notes/3.9.1.adoc | `code/CHANGELOG.md` (`[3.9.1]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 3.9.1 |
| main:release-notes/2.21.1.adoc | `code/CHANGELOG.md` (`[2.21.1]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 2.21.1 |
| main:release-notes/1.3.1.adoc | `code/CHANGELOG.md` (`[1.3.1]` section), seeded with `.github/scripts/release-notes-seed.mjs` | released in 1.3.1 |

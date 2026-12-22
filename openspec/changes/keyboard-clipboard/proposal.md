# Proposal

## Why

Ctrl/Cmd+C and Ctrl/Cmd+V in `WeaveCopyPasteNodesPlugin` go through the async Clipboard API (`navigator.clipboard.write/read/readText`), which needs a browser permission. An end user whose browser blocked it could not copy or paste, and nothing told them why: the reads are not in a `try`, so no `onPaste` error is emitted. The browser already hands the plugin the data of a keyboard copy or paste in the native `copy` and `paste` events, with no permission. Issue #1364; the showcase follow-up is InditexTech/weavejs-frontend#267.

## What Changes

- Ctrl/Cmd+C and Ctrl/Cmd+V use the native `copy` and `paste` events and `clipboardData`. They work with clipboard access blocked, for Weave nodes and for external text and images.
- `onPasteExternal` gains `text` and `files`, read synchronously from the native paste event. `items` is still filled, from the same native data, in the shape apps read today, so existing handlers keep working.
- `copy()` and `paste()` (menus, buttons) keep using the async Clipboard API. When access is blocked they emit exactly one error with `cause: 'ClipboardAccessBlocked'` (or `'ClipboardApiUnavailable'` when the API does not exist). Today `paste()` can emit two.
- `onPrepareCopy` is no longer emitted when nothing is selected, so an app's "Copying…" indicator is not left open.
- Fixes found while reading the code:
  - Any valid JSON on the clipboard counts as Weave data, so pasting `{"a":1}` does nothing and never reaches `onPasteExternal`. Only a payload with `weave` and `weaveMinPoint` counts.
  - Focusing the paste catcher takes focus from the stage and an external paste never gives it back, so shortcuts stop until the next click. The stage is refocused after every keyboard copy or paste.
  - The paste listener ignores `enabled`.
  - A keyboard paste onto an invalid target throws uncaught instead of emitting `onPaste` with `InvalidPasteTarget`.

## Capabilities

### New Capabilities
- `copy-paste/clipboard-access`: how keyboard and programmatic copy and paste read and write the clipboard, what `onPasteExternal` carries, and the errors emitted when access is blocked.

### Modified Capabilities

None. The `paste-at-point` change, still in flight, adds `copy-paste/paste-at-point`, which is about where pasted nodes land; the two do not share requirements.

## Impact

- Code: `code/packages/sdk/src/plugins/copy-paste-nodes/{copy-paste-nodes,types,constants}.ts` and its tests. Both this change and `paste-at-point` edit `copy-paste-nodes.ts`; whichever merges second resolves a textual conflict in `handlePaste` and `paste()`.
- Public API: additive. `WeaveCopyPasteNodesPluginOnPasteExternalEvent` gets optional `text` and `files`. New error `cause` values. Behaviour change: non-Weave JSON on the clipboard is now an external paste.
- Docs: `docs/src/modules/main/pages/build/plugins/copy-paste-nodes.adoc`, `docs/src/modules/sdk/pages/api-reference/plugins/copy-paste-nodes.adoc`, and the ledger in `AGENTS.md`.
- Showcase: `weavejs-frontend` text and image paste handlers should read `text` and `files`, and its toasts should explain blocked access (#267, depends on this change).
- Risk: browsers differ on firing native `copy` from a focused hidden element (Safari in particular), so a manual check in Chrome, Firefox and Safari with access blocked is part of the work.

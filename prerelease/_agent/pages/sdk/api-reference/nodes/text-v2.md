# WeaveTextV2Node

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/nodes/text-v2/

## Overview

The [WeaveTextV2Node](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/nodes/text-v2/text-v2.ts) class represents a text element on the Weave.js canvas, with editing drawn natively on the canvas instead of a DOM textarea overlay. It is a drop-in replacement for [WeaveTextNode](text.md); the existing class is unchanged and stays available.

Built on a `Konva.Shape` with its own layout engine, it keeps the editing and idle appearance identical, and supports opt-in rich text.

The class extends the [WeaveNode](node.md) class

## Type

This node `nodeType` property value is `text`, the same as `WeaveTextNode`.

> **Note**
> Existing documents load and render without migration. Register `WeaveTextV2Node` **instead of** `WeaveTextNode`: a Weave instance holds one handler per node type, so both cannot be registered together.

## Import

```ts
import { WeaveTextV2Node } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
const node = new WeaveTextV2Node({
  config: {
    edition: { outline: { color: "#0074ff", width: 1, padding: 0 } },
    sizeWarning: { threshold: 200000 },
  },
});
```

## Differences from WeaveTextNode

- Renders through `WeaveTextV2Shape` (a `Konva.Shape`) with Konva.Text-compatible getters (`text()`, `fontSize()`, `getTextWidth()`, …​). The `onEnterTextNodeEditMode` and `onExitTextNodeEditMode` event payload `node` is a `WeaveTextV2Shape`, not a `Konva.Text`.
- Editing happens on the canvas: a hidden proxy textarea handles typing, IME and clipboard, and the caret and selection are painted on the utility layer, together with an outline of the text box (useful with fixed width or height). There is no DOM overlay.
- Entering edit mode on existing text selects all of it (like Figma), so typing replaces it; a newly created node starts with the caret.
- Selection supports click, drag, double-click (word), triple-click (paragraph), arrows, Home/End and Up/Down on visual lines.
- Undo/redo is local to the edit session (typing, deletion, paste and IME composition each coalesce into one step). Leaving edit mode commits a single `updateNode`, skipped when the text is unchanged. While editing, keydown does not propagate to the page, so app-level undo does not fire; `window.weaveTextEditing` holds the editing node id.
- The pointer is a text cursor (I-beam) over the text box while editing and the default cursor outside it, also while dragging a selection. Elements with `data-weave-text-edit-keep` and touch pointers keep their own cursor. It is restored when the session ends.
- Clipboard: with rich text on, copy and cut write `text/plain` plus a `WEAVE_TEXT_MIME` payload (`{ v: 1, blocks }`) that paste restores with marks and lists. Otherwise it is plain text. Large pastes are laid out in time slices.
- While editing, the stage pans to keep the caret in view; the margin is `edition.followPadding`.
- A pointer press inside an element with the attribute `data-weave-text-edit-keep` does not end the edit session, so an app toolbar or sidebar can apply formatting commands to the live selection. Mouse-down on such an element keeps focus on the editor, except on form fields (`input`, `textarea`, `select`, `contenteditable`), which take focus normally. Portaled popups (for example a font picker) need the attribute too.
- All four layouts (`smart`, `auto-all`, `auto-height`, `fixed`) keep their behavior. Auto-sized layouts measure from the engine and no longer depend on the zoom level.
- [WeaveTextToolAction](../actions/text-tool.md) works with it unchanged.

## Content model

Content is stored as `blocks` (paragraphs) of `runs` (`{ t, m }`: text and marks). The `text` prop stays as a derived mirror. A node without `blocks` is synthesized from `text` on load without rewriting the document; a whole-text `link` becomes a full-range `link` mark.

Marks are `bold`, `italic`, `underline`, `strike`, `color`, `size` and `family` `lineHeight` (a multiplier of the run font size, clamped to 0.5 to 4) and `link` (a per-run URL). `size` is a ratio of the node `fontSize`, so resizing the node or calling `setBaseFontSize` scales every run. Blocks may carry `kind` (`ul` or `ol`), `depth` and `start` to form lists, and `align` (`left`, `center` or `right`) for the paragraph. An empty block may also carry `m` (marks, never `link`) so a new list item keeps the previous item’s size and format before any text is typed; it is dropped once the block has text. Documents without marks and lists are byte-identical to before.

Marks and lists already present in a document always render and are preserved when the text is edited, whatever `richText.enabled` is, so every client shows the same document.

## Rich text

Rich text is switched on **per node** with the boolean attribute `richText`. Nodes without the attribute follow `config.richText.enabled` (default `false`), so you can offer a plain and a rich text tool in the same app (see [WeaveTextToolAction](../actions/text-tool.md)). Turning it off for a node only removes the commands: marks and lists already in it still render. The toolbar is yours: the node only exposes commands, a format query and events.

```ts
const handler = instance.getNodeHandler<WeaveTextV2Node>("text");

handler.toggleMark(node, "bold");                       // whole text, or the editor selection
handler.applyMark(node, "color", "#ff0000", { start: 0, end: 5 });
handler.applyMark(node, "size", 24);                    // px
handler.toggleList(node, "ul");
handler.indent(node);
handler.setBaseFontSize(node, 32);                      // scales every run
const format = handler.getSelectionFormat(node);
```

- While the node is being edited the commands act on the editor selection (the `range` argument is ignored) and each one is a single session-undo entry. At a collapsed caret, mark commands set the marks of the next typed text.
- On a selected node that is not being edited they act on `range` (UTF-16 offsets into `text`, default: the whole text) and are one `updateNode`, so one Weave undo step. This lets an application edit text from a modal.
- When rich text is off for the node every command returns `false` and does nothing. `isRich(node)` reports it, so a toolbar can show or hide itself. `isRichTextEnabled()` without arguments returns the handler default (`config.richText.enabled`).

| Method | Description |
| --- | --- |
| `applyMark(node` | Set a mark (`undefined` clears it). `size` is in px and stored as a ratio. |
| `toggleMark(node` | Toggle a boolean mark (`bold`, `italic`, `underline`, `strike`): off when the whole range has it. |
| `setAlign(node` | Align every paragraph the range touches (`undefined` goes back to the node `align`). Alignment is per paragraph, never per line. |
| `toggleList(node` | Toggle `ul` / `ol` on the blocks of the range. |
| `indent(node` / `outdent(node` | Change the depth of every block in the range, list items and plain paragraphs. A plain paragraph is indented by `depth` steps (see `richText.indentStep`); outdent at depth 0 does nothing on a paragraph and removes the marker on a list item. |
| `setRunLink(node` / `removeRunLink(node` | Link a range to an absolute http(s) URL (others return `false`), or remove it. Same as `applyMark` with `link`. |
| `setBaseFontSize(node` | Set the node `fontSize`. Event reason `base-size`. |
| `getSelectionFormat(node` | Per mark (including `lineHeight` and `align`) `{ state: 'all' |
| 'none' | 'some', value? }`, `size` in px, `list: { kind, depth? }` for list items and `indent: { state: 'all' |
| 'none' | 'some', depth? }` for the paragraph depth of plain (non-list) blocks. The two never include each other’s blocks. |

When editing with rich text enabled: Ctrl/Cmd + B, I, U toggle marks; Enter continues a list item (and the formatting of the text before it) and exits on an empty one; Backspace at the start of an item outdents it or removes the marker, and at the start of an indented paragraph outdents it by one level; Tab / Shift+Tab change the depth of list items and paragraphs (a collapsed caret indents the whole paragraph). Pasting a `WEAVE_TEXT_MIME` payload restores its marks and lists; other text is inserted as plain text with the marks at the caret. With it disabled, Enter in a list item still creates an item with the same `kind` and `depth`.

Link runs are drawn with `link.defaultColor` and an underline; the hovered run uses `link.hoverColor` and the cursor becomes a pointer only over the run. Ctrl/Cmd + click opens it, as does a click on an already-selected node. Only http(s) URLs render and open. A node-level `link` (see [Hyperlinks](text.md#hyperlinks)) takes precedence. Links render whatever `richText.enabled` is; creating and removing them is a command.

A line is as tall as its tallest run: the `lineHeight` mark of a run, or the node `lineHeight`, times the run font size. Only the lines that contain the marked text change height, and a smaller value next to a taller run on the same line has no visible effect. Empty paragraphs use the node `lineHeight`. The node `align` and `lineHeight` are defaults: changing them does not clear paragraph or run values. Vertical alignment (`verticalAlign`) stays a setting of the whole node.

Lists show markers in a gutter (`disc`, `circle`, `square`; `1.`, `a.`, `i.` by depth). Numbering is continuous across consecutive same-depth items and restarts after a plain paragraph or a shallower item; `start` sets the first number. Markers are not part of `text`. With centre or right alignment the marker stays attached to the first line of its item.

Press Shift+Enter inside a list item to add another paragraph to it: a continuation block (`cont: true`) with the item indent and no marker. It does not break the numbering. Enter in a continuation starts a new item, and Backspace at its start merges it into the previous paragraph.

Plain paragraphs can be indented too: each level moves every line of the paragraph (wrapped lines included) one `indentStep` to the right, with no marker. The indent is kept when you edit, press Enter, copy and paste, and renders for everyone even when rich text is off. Clients on an older version show these paragraphs without indent.

Images export with the formatting. Exporting to PDF rasterizes each frame, so it follows the image. Register every font family you use in runs on the server as well.

## Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `config` | `DeepPartial<WeaveTextV2Properties>` |   |   | Config parameters for the node. |

## Configuration

Same properties as [WeaveTextNode](text.md), except `edition`, plus:

> **Warning**
> `edition.borderSize` does not exist on `WeaveTextV2Node`: there is no DOM textarea border to size. Passing it is a type error. Use `edition.outline` instead.

| Property | Default | Description |
| --- | --- | --- |
| `edition.outline.enabled` | `true` | Draw an outline of the text box while editing. |
| `edition.outline.color` | `#0074ff` | Outline colour. |
| `edition.outline.width` | `1` | Outline width in screen pixels (constant across zoom levels). |
| `edition.outline.padding` | `0` | Gap between the text box and the outline, in screen pixels. |
| `edition.followPadding` | `{ top: 40, right: 40, bottom: 40, left: 40 }` | While editing, the stage pans to keep the caret inside the container. This is the margin kept between the caret and each edge, in screen pixels. Raise a side when app UI (toolbars, sidebars) covers that edge. |
| `richText.enabled` | `false` | Default for nodes without a `richText` attribute: formatting commands, shortcuts and list key rules. |
| `richText.indentStep` | `1.5` | List and paragraph indent per depth, as a multiple of `fontSize`. The total indent is limited so at least 4 times `fontSize` stays for text in fixed-width nodes. Must be the same on every client. |
| `sizeWarning.threshold` | `200000` | Serialized size of `blocks` (characters) above which the `onTextSizeWarning` event is emitted. Content is never truncated. |

## Events

| Event | Payload | Description |
| --- | --- | --- |
| `onEnterTextNodeEditMode` | `{ node: WeaveTextV2Shape }` | An edit session started. |
| `onExitTextNodeEditMode` | `{ node: WeaveTextV2Shape }` | An edit session ended and its content was committed. |
| `onTextSelectionChange` | `{ node, start, end, format }` | The selection, caret or content changed while editing (throttled). |
| `onTextFormatChange` | `+{ node, format, reason: 'command' | 'undo' |
| 'redo' | 'base-size' }+` | A format command, undo, redo or base size change ran. |
| `onTextSizeWarning` | `{ node: WeaveTextV2Shape, size: number, threshold: number }` | The serialized `blocks` grew past `sizeWarning.threshold`. Emitted once per crossing. |

## Hyperlinks

Same behavior and methods as [WeaveTextNode](text.md#hyperlinks): `getLink`, `setLink` and `removeLink`. Removing the link also removes the link underline. Link hover colour and the pointer cursor only show while Ctrl/Cmd is held, and Ctrl/Cmd + click opens the URL. While it is held the blue hover halo of the node is hidden.

## Exports

`WeaveTextV2Node`, `WeaveTextV2Shape`, `TextLayoutEngine`, `TextEditSession`, `TextEditModel` and the related types. `TextEditSession` works on a `TextEditTarget` and a `TextEditHost`, so other shapes can reuse the layout engine and the editor. The pure model functions (`applyMark`, `toggleList`, `listMarkers`, `getSelectionFormat`, …​) and `clearSyntheticItalicCache` are exported too.

## Server side

Measurement and painting work on the node-canvas backend (`setupCanvasBackend()`) and were also verified on the skia-canvas backend (`setupSkiaBackend()`). Register fonts in your app; they are not registered by the SDK.

### Italic on the server

Browsers slant (synthesize) italic text when a font family has no italic file. skia-canvas and node-canvas do not: the text comes out upright. `WeaveTextV2Shape` detects this on the server by rendering a small probe with the run’s font, and when the italic does not render slanted it applies the same slant browsers use (a shear of about 14 degrees, on the glyphs only). Families that have a real italic file are drawn with it, unchanged. It works the same on both backends and never runs in a browser. Layout is not affected: wrapping and line breaks are identical to the canvas.

The result is cached per font. If you register fonts after the first render, call `clearSyntheticItalicCache()` so it is probed again.

> **Note**
> The slant is close to, but not pixel-identical with, the one Chrome draws. Server images of
> text with italic runs in families without an italic file now come out slanted instead of upright.

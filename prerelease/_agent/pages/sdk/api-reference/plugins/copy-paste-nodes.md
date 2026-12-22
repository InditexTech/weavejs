# WeaveCopyPasteNodesPlugin

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/plugins/copy-paste-nodes/

## Overview

The [WeaveCopyPasteNodesPlugin](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/plugins/copy-paste-nodes/copy-paste-nodes.ts) class that enables copying and pasting nodes within the collaborative canvas environment.

It provides users with familiar keyboard shortcuts: Ctrl / Cmd + C to copy and Ctrl / Cmd + V to paste, helping them duplicate nodes or selections easily while keeping all changes synchronized in real-time across connected users.

This plugin improves productivity and usability, especially in complex design, diagramming, or whiteboard-style applications.

The class extends the [WeavePlugin](plugin.md) class

## Name

This plugin `name` property value is `copyPasteNodes`.

## Import

```shell
import { WeaveCopyPasteNodesPlugin } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveCopyPasteNodesPlugin(params?: WeaveCopyPasteNodesPluginParams);
```

## TypeScript types

```ts
const WEAVE_COPY_PASTE_PASTE_MODES = {
  ["INTERNAL"]: "internal",
  ["EXTERNAL"]: "external",
  ["NOT_ALLOWED"]: "not-allowed",
  ["CLIPBOARD_API_ERROR"]: "clipboard-api-error",
  ["CLIPBOARD_API_NOT_SUPPORTED"]: "clipboard-api-not-supported",
} as const;

const WEAVE_COPY_PASTE_ERROR_CAUSES = {
  ["CLIPBOARD_ACCESS_BLOCKED"]: "ClipboardAccessBlocked",
  ["CLIPBOARD_API_UNAVAILABLE"]: "ClipboardApiUnavailable",
  ["INVALID_PASTE_TARGET"]: "InvalidPasteTarget",
} as const;

const WEAVE_COPY_PASTE_CONFIG_DEFAULT = {
  canPasteOnto: (node: WeaveStateElement, atTarget: Konva.Container) => {
    const targetType = atTarget.getAttrs().nodeType;

    if (targetType === "frame" && node.type === "frame") {
      return false;
    }

    return true;
  },
  paddingOnPaste: {
    enabled: false,
    paddingX: 0,
    paddingY: 0,
  },
  fitOnPaste: true,
} as const;

type WeaveCopyPasteNodesPluginOnCopyEvent = { error?: Error } | undefined;
type WeaveCopyPasteNodesPluginOnPasteEvent = {
  error?: Error;
  pastedNodes?: string[];
};
type WeaveCopyPasteNodesPluginOnPasteExternalEvent = {
  items?: ClipboardItems;
  dataList?: DataTransferItemList;
  text?: string;
  files?: File[];
  positionCalculated: boolean;
  position: Vector2d;
};

type WeaveCopyPastePasteModeKeys = keyof typeof WEAVE_COPY_PASTE_PASTE_MODES;
type WeaveCopyPastePasteMode =
  | (typeof WEAVE_COPY_PASTE_PASTE_MODES)[WeaveCopyPastePasteModeKeys]
  | undefined;

type WeavePasteModel = {
  weaveInstanceId: string;
  weave: Record<string, WeaveStateElement>;
  weaveMinPoint: Vector2d;
};

type WeaveToPasteNode = {
  konvaNode: Konva.Node;
  node: NodeSerializable;
};

type PaddingOnPaste = {
  enabled: boolean;
  paddingX: number;
  paddingY: number;
};

type WeaveCopyPasteNodesPluginPasteOptions = {
  fit?: boolean;
};

export type WeaveCanPasteOntoFunction = (
  node: WeaveStateElement,
  atTarget: Konva.Container,
) => boolean;

type WeaveCopyPasteNodesPluginConfig = {
  canPasteOnto: WeaveCanPasteOntoFunction;
  paddingOnPaste: PaddingOnPaste;
  fitOnPaste: boolean;
};

type WeaveCopyPasteNodesPluginParams = {
  config?: Partial<WeaveCopyPasteNodesPluginConfig>;
  getImageBase64: (instance: Weave, nodes: Konva.Node[]) => Promise<string>;
};
```

## Parameters

For `WeaveCopyPasteNodesPlugin`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `config` | `WeaveCopyPasteNodesPluginConfig` |   | Config parameters for the plugin. |
| `getImageBase64` | `(instance: Weave` |   | A function that is called to get the image (as Base64 URL) from the nodes provided, used to set the image onto the clipboard to it can be pasted on external apps. |

For `WeaveCopyPasteNodesPluginConfig`:

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `canPasteOnto` | `WeaveCanPasteOntoFunction` |   | `WEAVE_COPY_PASTE_CONFIG_DEFAULT.canPasteOnto` | Function that returns when a node to be pasted can be pasted onto the specified target |
| `paddingOnPaste` | `PaddingOnPaste` |   | `{ enabled: false` | Allows to add a padding when pasting internally. The padding applies only to pastes without an explicit point, so `paste(position, relativePosition)` always lands on the point and does not change the accumulated padding. |
| `fitOnPaste` | `boolean` |   | `true` | Fit the camera to the pasted nodes after a paste. A plain paste recentres on the pasted nodes, a paste at a point does not move the camera when they are already inside the viewport. The `fit` option of `paste` overrides this value for one call. |

## Methods

### copy

```ts
async copy(): void
```

This method copy the selected nodes to the clipboard, using the asynchronous Clipboard API, which needs the browser’s clipboard permission. Nothing is emitted when no node is selected.

If the browser blocks the access, `onCopy` is emitted once with an `Error` whose `cause` is `ClipboardAccessBlocked`. If the Clipboard API does not exist, the `cause` is `ClipboardApiUnavailable`.

### paste

```ts
paste(
  position?: Konva.Vector2d,
  relativePosition?: Konva.Vector2d,
  options?: WeaveCopyPasteNodesPluginPasteOptions
): Promise<void>
```

This method paste onto the stage the contents of the clipboard ir are supported by Weave.js.

When `position` (in screen pixels) and `relativePosition` (in stage coordinates) are given, the top-left corner of the pasted nodes is placed on that point, on the canvas or inside a frame, on every repeated paste. `paddingOnPaste` is not applied in this case.

This method reads the clipboard with the asynchronous Clipboard API, which needs the browser’s clipboard permission. If the browser blocks the access, `onPaste` is emitted once (not twice) with an `Error` whose `cause` is `ClipboardAccessBlocked`, or `ClipboardApiUnavailable` if the API does not exist. Only text that holds a Weave payload is pasted as nodes, any other text is an external paste.

After pasting internal nodes the camera is fitted to them unless `options.fit` (or, when it is not set, the `fitOnPaste` config) is `false`. A plain paste recentres on the pasted nodes, as always. A paste at a point does not move the camera when the pasted nodes are already visible.

| Parameter | Type | Description |
| --- | --- | --- |
| `position` | `Konva.Vector2d` | Point of the paste in screen pixels. |
| `relativePosition` | `Konva.Vector2d` | The same point in stage coordinates, used to find the container under it. |
| `options.fit` | `boolean` | Fit the camera after the paste for this call. Overrides `fitOnPaste`. |

### getAvailablePasteMode

```ts
async getAvailablePasteMode(
  canHandleExternal: (items: ClipboardItems) => Promise<boolean>
): Promise<WeaveCopyPastePasteMode>
```

This method determines the paste mode based on what’s on the clipboard.

If there is something on the Weave clipboard (meaning an user copy something on Weave or on other tab) will return `internal`.

If there is something on the clipboard copied from an external site (not a Weave app), it will provide the clipboard items to the provided callback in order to determine if our app can manage the external elements on the clipboard, if the callback returns `true` then the method will return `external`.

If there is nothing on the clipboard (internal or external), the method will return `not-allowed`

If there is an error using the clipboard API, then the method will return `clipboard-api-error`.

If the [Clipboard API](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard_API) is no supported the method will return `clipboard-api-not-supported`.

## Events

### onCopy

```ts
onCopy: WeaveCopyPasteNodesPluginOnCopyEvent;
```

The `onCopy` event is called when an user triggered a copy action and the copy finished. If it failed, the `error` property holds the reason, see [Error causes](#error-causes).

The keyboard shortcut Ctrl / Cmd + C uses the browser’s copy event and needs no clipboard permission. `onPrepareCopy` is emitted right before a copy of selected nodes, and not when nothing is selected.

### onPaste

```ts
onPaste: WeaveCopyPasteNodesPluginOnPasteEvent;
```

The `onPaste` event is called when an user triggered a paste action and the paste finished.

### onPasteExternal

```ts
onPasteExternal: WeaveCopyPasteNodesPluginOnPasteExternalEvent;
```

The `onPasteExternal` event is called when an user triggers a paste action from elements external to the actual tab of the browser.

With the keyboard shortcut Ctrl / Cmd + V, which needs no clipboard permission, the event carries the pasted `text` and `files` and also `items` built from the same data. The text, the files and the items are available at once, so a handler can read them without any permission. `positionCalculated` is `true` and `position` is the centre of the visible stage.

| Clipboard | `text` and `files` | `items` |
| --- | --- | --- |
| Text | the text, no files | one item with `text/plain` (and `text/html` if present) |
| One image | no text, the image | one item with the type of the image |
| Several files | no text, all files | one item per file |
| Text and image | the text, the image | one item with the types of both |

`paste()` fills only `items`.

## Error causes

```ts
error.cause
```

| Cause | When |
| --- | --- |
| `ClipboardAccessBlocked` | The browser blocks the clipboard permission. Sent by `copy()` in `onCopy` and by `paste()` in `onPaste`, once. Keyboard shortcuts are not affected. |
| `ClipboardApiUnavailable` | The Clipboard API does not exist, for example outside a secure context. |
| `InvalidPasteTarget` | The copied nodes cannot be pasted onto the target, see `canPasteOnto`. Also sent by a keyboard paste. |

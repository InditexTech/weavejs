# WeaveMoveToolAction

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/actions/move-tool/

## Overview

The [WeaveMoveToolAction](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/actions/move-tool/move-tool.ts) class that enables users to pan (move) the entire canvas by dragging the background. It is specifically designed to allow easy navigation across large or zoomed-in canvases without altering the position of nodes or layers.

This tool acts as a navigation aid, switching the canvas into a mode where dragging translates the viewport rather than interacting with individual elements.

The class extends the [WeaveAction](action.md) class.

## Name

This action `name` property value is `moveTool`.

## Import

```shell
import { WeaveMoveToolAction } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveMoveToolAction();
```

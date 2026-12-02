# WeaveRectangleToolAction

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/actions/rectangle-tool/

## Overview

The [WeaveRectangleToolAction](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/actions/rectangle-tool/rectangle-tool.ts) class that allows users to create rectangle shapes on the canvas by clicking and dragging. It provides a smooth, intuitive way to add structured, resizable rectangular elements that can serve as building blocks for diagrams, layouts, mockups, and more.

Each interaction results in the creation of a [WeaveRectangleNode](../nodes/rectangle.md), added to the shared state and synchronized across all users.

While dragging, hold `Shift` to draw a square, `Alt`/`Option` to draw from the initial point as the center, or both to combine the behaviors.

The class extends the [WeaveAction](action.md) class.

## Name

This action `name` property value is `rectangleTool`.

## Import

```shell
import { WeaveRectangleToolAction } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveRectangleToolAction();
```

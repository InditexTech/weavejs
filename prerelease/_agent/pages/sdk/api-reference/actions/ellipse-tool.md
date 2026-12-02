# WeaveEllipseToolAction

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/actions/ellipse-tool/

## Overview

The [WeaveEllipseToolAction](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/actions/ellipse-tool/ellipse-tool.ts) class that allows users to create ellipse shapes on the canvas by clicking and dragging. It provides a smooth, intuitive way to add structured, resizable rectangular elements that can serve as building blocks for diagrams, layouts, mockups, and more.

Each interaction results in the creation of a [WeaveEllipseNode](../nodes/ellipse.md), added to the shared state and synchronized across all users.

While dragging, hold `Shift` to draw a circle, `Alt`/`Option` to draw from the initial point as the center, or both to combine the behaviors.

The class extends the [WeaveAction](action.md) class.

## Name

This action `name` property value is `ellipseTool`.

## Import

```shell
import { WeaveEllipseToolAction } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveEllipseToolAction();
```

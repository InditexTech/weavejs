# WeaveRegularPolygonToolAction (deprecated)

Source: https://inditextech.github.io/weavejs/5.4.2/sdk/api-reference/actions/regular-polygon-tool/

> **Warning**
> Deprecated
>
> This action is deprecated. Use the [WeavePolygonToolAction](polygon-tool.md) instead.

## Overview

The [WeaveRegularPolygonToolAction](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/actions/regular-polygon-tool/regular-polygon-tool.ts) class that allows users to create regular polygons shapes on the canvas by clicking and dragging. It provides a smooth, intuitive way to add structured, resizable star elements .

Each interaction results in the creation of a [WeaveRegularPolygonNode](../nodes/star.md), added to the shared state and synchronized across all users.

The class extends the [WeaveAction](action.md) class.

## Name

This action `name` property value is `regularPolygonTool`.

## Import

```shell
import { WeaveRegularPolygonToolAction } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveRegularPolygonToolAction();
```

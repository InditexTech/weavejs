# WeaveStarToolAction

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/actions/star-tool/

## Overview

The [WeaveStarToolAction](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/actions/star-tool/star-tool.ts) class that allows users to create star shapes on the canvas by clicking and dragging. It provides a smooth, intuitive way to add structured, resizable star elements .

Each interaction results in the creation of a [WeaveStarNode](../nodes/star.md), added to the shared state and synchronized across all users.

The class extends the [WeaveAction](action.md) class.

## Name

This action `name` property value is `starTool`.

## Import

```shell
import { WeaveStarToolAction } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveStarToolAction();
```

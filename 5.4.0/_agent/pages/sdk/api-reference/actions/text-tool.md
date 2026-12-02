# WeaveTextToolAction

Source: https://inditextech.github.io/weavejs/5.4.0/sdk/api-reference/actions/text-tool/

## Overview

The [WeaveTextToolAction](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/actions/text-tool/text-tool.ts) class that allows users to insert text nodes onto the canvas by clicking. It provides a fast and intuitive way to add labels, notes, annotations, or any textual content within a collaborative visual environment.

Each interaction results in the creation of a [WeaveTextNode](../nodes/text.md), ready for direct editing and synchronized in real time with all connected users.

The class extends the [WeaveAction](action.md) class.

## Name

This action `name` property value is `textTool`.

## Import

```shell
import { WeaveTextToolAction } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveTextToolAction();
```

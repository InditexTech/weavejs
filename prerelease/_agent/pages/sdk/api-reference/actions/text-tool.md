# WeaveTextToolAction

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/actions/text-tool/

## Overview

The [WeaveTextToolAction](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/actions/text-tool/text-tool.ts) class that allows users to insert text nodes onto the canvas by clicking. It provides a fast and intuitive way to add labels, notes, annotations, or any textual content within a collaborative visual environment.

Each interaction results in the creation of a [WeaveTextNode](../nodes/text.md), ready for direct editing and synchronized in real time with all connected users. The action looks the node up by its type (`text`), so it works the same with [WeaveTextV2Node](../nodes/text-v2.md), whichever of the two is registered.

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

## Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `name` | `string` |   | `textTool` | Action name, to register several text tools. |
| `props` | `WeaveElementAttributes` |   |   | Props added to every node the tool creates. |

Offer a plain and a rich text tool, with [WeaveTextV2Node](../nodes/text-v2.md):

```ts
actions: [
  new WeaveTextToolAction(),
  new WeaveTextToolAction({ name: "richTextTool", props: { richText: true } }),
]
```

<!--
SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)

SPDX-License-Identifier: Apache-2.0
-->

# @inditextech/weave-sdk

The headless engine of [Weave.js](https://inditextech.github.io/weavejs/latest/), a framework for building visual, real-time collaborative apps. It provides the `Weave` class and the default nodes, actions and plugins for canvas rendering, interaction handling and shared state. It is UI-framework agnostic; synchronization comes from a store package (WebSockets, Azure Web PubSub or Standalone), powered by [Yjs](https://github.com/yjs/yjs) CRDTs.

## Install

```sh
npm install @inditextech/weave-types @inditextech/weave-sdk
```

All Weave.js packages are ES modules only. Pick a store package for your transport (for example `@inditextech/weave-store-websockets`) and, in React apps, `@inditextech/weave-react`.

## Usage

```ts
import {
  Weave,
  WeaveStageNode,
  WeaveLayerNode,
  WeaveGroupNode,
  WeaveRectangleNode,
  WeaveMoveToolAction,
  WeaveSelectionToolAction,
  WeaveRectangleToolAction,
} from "@inditextech/weave-sdk";

// `store` comes from a store package, see the store docs
const instance = new Weave(
  {
    store,
    nodes: [
      new WeaveStageNode(),
      new WeaveLayerNode(),
      new WeaveGroupNode(),
      new WeaveRectangleNode(),
    ],
    actions: [
      new WeaveMoveToolAction(),
      new WeaveSelectionToolAction(),
      new WeaveRectangleToolAction(),
    ],
    plugins: [],
    fonts: [{ id: "Arial", name: "Arial, sans-serif" }],
  },
  { container: "weaveContainer", width: 1920, height: 1080 }
);
```

The full walkthrough, with stores, plugins and every node and action, is in the SDK documentation.

## Documentation

- Documentation site: <https://inditextech.github.io/weavejs/latest/>
- SDK overview and API reference: <https://inditextech.github.io/weavejs/latest/sdk/>
- Quickstart (a local canvas with your AI coding agent): <https://inditextech.github.io/weavejs/latest/main/quickstart/>
- Source and issues: <https://github.com/InditexTech/weavejs>

## Using AI coding agents

Your training data is likely older than the version you install. Point the agent at the documentation for your installed version rather than relying on memory. The [`@inditextech/weave-mcp`](https://inditextech.github.io/weavejs/latest/main/weave-mcp/) server gives it the docs and your installed type signatures, and the site publishes Markdown pages and an agent index (see "Use Weave.js with AI" in the docs).

## Contributing

This package lives in a monorepo (`code/`). To build, lint or link it, see [CONTRIBUTING.md](https://github.com/InditexTech/weavejs/blob/main/CONTRIBUTING.md).

## License

Apache-2.0

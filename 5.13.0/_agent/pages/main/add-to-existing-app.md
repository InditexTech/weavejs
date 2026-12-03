# Add Weave.js to an existing app

Source: https://inditextech.github.io/weavejs/5.13.0/main/add-to-existing-app/

This page adds a Weave.js canvas to an application you already have. To start a new project, follow the [Quickstart](quickstart.md) instead: it sets up the same canvas from an empty folder, with or without an AI agent.

The canvas here runs in the browser on the [Standalone store](build/stores/standalone-store.md), with no backend. For real-time collaboration, see [Make it collaborative](#collaboration).

## Before you start

- Your application uses React, and meets the [requirements](requirements.md): Node.js, React earlier than `19`, and exact `konva` and `yjs` versions. Check the React version your application has, because some framework templates install React 19 by default.

## Step by step

### 1. Install Weave.js

```shell
npm install \
  @inditextech/weave-react@5.13.0 \
  @inditextech/weave-renderer-konva-base@5.13.0 \
  @inditextech/weave-sdk@5.13.0 \
  @inditextech/weave-store-standalone@5.13.0 \
  @inditextech/weave-types@5.13.0 \
  konva@10.0.2 yjs@13.6.27
```

`konva` and `yjs` are installed with the exact versions the [requirements](requirements.md#peer-dependencies) list.

### 2. Register what the canvas needs

Weave.js only knows the nodes, actions and plugins you register. This is the minimal set for a canvas with selection, a rectangle and text, zoom and panning: the stage, layer and group nodes, one node for each tool, the actions, and the plugins for selection, zoom, panning and resizing.

```tsx
import {
  WeaveGroupNode,
  WeaveLayerNode,
  WeaveMoveToolAction,
  WeaveNodesSelectionPlugin,
  WeaveRectangleNode,
  WeaveRectangleToolAction,
  WeaveSelectionToolAction,
  WeaveStageNode,
  WeaveStagePanningPlugin,
  WeaveStageResizePlugin,
  WeaveStageZoomPlugin,
  WeaveTextNode,
  WeaveTextToolAction,
  WeaveZoomInToolAction,
  WeaveZoomOutToolAction,
} from '@inditextech/weave-sdk';

export const createNodes = () => [
  new WeaveStageNode(),
  new WeaveLayerNode(),
  new WeaveGroupNode(),
  new WeaveRectangleNode(),
  new WeaveTextNode(),
];

export const createActions = () => [
  new WeaveMoveToolAction(),
  new WeaveSelectionToolAction(),
  new WeaveRectangleToolAction(),
  new WeaveTextToolAction(),
  new WeaveZoomInToolAction(),
  new WeaveZoomOutToolAction(),
];

export const createPlugins = () => [
  new WeaveStageResizePlugin(),
  new WeaveStagePanningPlugin(),
  new WeaveStageZoomPlugin(),
  new WeaveNodesSelectionPlugin(),
];
```

See [what each action needs registered](build/actions/index.md#what-each-action-needs-registered) before you add more tools.

### 3. Mount the canvas

Add a component that creates the store, the renderer, the nodes, the actions and the plugins, and renders a `WeaveProvider` around a container element for the canvas.

```tsx
import React from 'react';
import { WeaveProvider } from '@inditextech/weave-react';
import { WeaveKonvaBaseRenderer } from '@inditextech/weave-renderer-konva-base';
import { WeaveStoreStandalone } from '@inditextech/weave-store-standalone/client';
import { createActions, createNodes, createPlugins } from './weave-setup';

const FONTS = [{ id: 'Arial', name: 'Arial, sans-serif' }];

export function Board() {
  // Weave.js destroys the store when the instance is destroyed, so a store cannot be reused:
  // everything the instance owns is created inside the effect.
  const [setup, setSetup] = React.useState<{
    store: WeaveStoreStandalone;
    renderer: WeaveKonvaBaseRenderer;
    nodes: ReturnType<typeof createNodes>;
    actions: ReturnType<typeof createActions>;
    plugins: ReturnType<typeof createPlugins>;
  } | null>(null);

  React.useEffect(() => {
    const store = new WeaveStoreStandalone(
      { roomData: undefined },
      { getUser: () => ({ id: 'local-user', name: 'Local user', email: 'local@example.com' }) }
    );
    setSetup({ store, renderer: new WeaveKonvaBaseRenderer(), nodes: createNodes(), actions: createActions(), plugins: createPlugins() });
    return () => setSetup(null);
  }, []);

  if (!setup) return null;

  return (
    <WeaveProvider
      getContainer={() => document.getElementById('weave') as HTMLDivElement}
      store={setup.store}
      renderer={setup.renderer}
      fonts={FONTS}
      nodes={setup.nodes}
      actions={setup.actions}
      plugins={setup.plugins}
    >
      <div id="weave" style={{ width: '100%', height: '100%' }} />
    </WeaveProvider>
  );
}
```

Give the container a size, because the canvas fills it. Tools run through `useWeave((state) ⇒ state.instance)?.triggerAction('rectangleTool')`; the [Quickstart](quickstart.md#by-hand) has a complete toolbar built that way.

> **Note**
> Do not wrap the canvas in `React.StrictMode`
>
> In development, StrictMode unmounts the canvas before Weave.js has started, and Weave.js logs an error from `destroy()`.

### With Next.js

Weave.js draws on a browser canvas, so the component must run on the client: start it with `'use client'`. With the Next.js 14 setup the previous version of this guide used, `next.config.mjs` also needs:

```js
const nextConfig = {
  reactStrictMode: false,
  experimental: { serverComponentsExternalPackages: ['yjs'] },
}

export default nextConfig
```

Next.js 15 installs React 19, which Weave.js does not support yet, so pin React to a supported version as described in the [requirements](requirements.md#peer-dependencies).

## Make it collaborative

To let several users edit the same canvas, replace the Standalone store with a store that connects to a backend, and run that backend.

- [Choosing a store](build/stores/index.md#choosing-a-store) compares the Standalone, WebSockets and Azure Web PubSub stores.
- [WebSockets store](build/stores/websockets-store.md) and the [WebSockets store setup](../store-websockets/setup.md) list what the server and the client need. This is the store to start with when you host the server yourself.
- The [weavejs-backend](https://github.com/InditexTech/weavejs-backend) and [weavejs-frontend](https://github.com/InditexTech/weavejs-frontend) repositories are complete, working applications, with a separate backend and frontend. They are the reference for a production setup; [Application structure](application-structure.md) explains how the two fit together.

## Next steps

- Read [Best practices](build/best-practices.md).
- Add more tools and nodes from the [Build](build/index.md) section.
- Learn how agents use the documentation in [Use Weave.js with AI](use-with-ai.md).

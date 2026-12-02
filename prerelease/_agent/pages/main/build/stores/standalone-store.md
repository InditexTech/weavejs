# Standalone

Source: https://inditextech.github.io/weavejs/prerelease/main/build/stores/standalone-store/

![Room data goes into the standalone store which renders it and an image comes out](https://inditextech.github.io/weavejs/prerelease/main/_images/stores/standalone-store-poster-light.png)

## Introduction

The Standalone Store is a store for Weave.js with no transport and no backend. It keeps the room in memory and renders it. It has two uses:

- A [local, single-user canvas in the browser](#browser): no server and no cloud service.
- Rendering a saved room on the server, to [export an image](#server-side-image-exporting).

If several users must work on the same canvas, use a collaborative store instead. See [Choosing a store](index.md#choosing-a-store).

## Local canvas in the browser

Import the store from the `client` entry of the package and create it with `roomData` set to `undefined`, which starts an empty canvas:

```ts
import { WeaveStoreStandalone } from "@inditextech/weave-store-standalone/client";

const store = new WeaveStoreStandalone(
  { roomData: undefined }, (1)
  {
    getUser: () => ({ id: "local-user", name: "Local user", email: "local@example.com" }), (2)
  }
);
```

| **1** | `roomData` is a required key. Use `undefined` to start empty, or pass the data of a saved room to load it. |
| --- | --- |
| **2** | The store needs the current user, even with a single user. |

Pass the store to the Weave.js instance, or to the `WeaveProvider` of the [React package](../../../react/index.md), like any other store.

> **Important**
> Create the store inside the effect that starts Weave.js
>
> Destroying a Weave.js instance disconnects its store, and the store destroys its document. A destroyed store cannot be reused, so create the store (and the renderer) inside the effect each time, instead of keeping one in module scope.
>
> In React StrictMode, development builds unmount the canvas before Weave.js has started, and Weave.js 5.12 logs an error from `destroy()`. The Quickstart does not use StrictMode.

The browser needs only the `konva` and `yjs` packages that every Weave.js package depends on. The `canvas` package is for server-side rendering only.

Limits of this use:

- The state lives in memory. Refreshing the page starts an empty canvas again.
- There is no collaboration: no other user can join the canvas.
- Plugins that show other users, such as the users pointers and the connected users, have nothing to show.

## Server-side image exporting

The Standalone Store is the store behind server-side rendering. Follow the [Server-side rendering](../server-side-rendering.md) guide to render a room on the server and export it as an image.

## Usage

Check the [Standalone store](../../../store-standalone/index.md) package API reference.

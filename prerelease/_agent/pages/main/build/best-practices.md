# Best practices

Source: https://inditextech.github.io/weavejs/prerelease/main/build/best-practices/

These rules come from the mistakes that are most common when building with Weave.js. They apply to every application, whether a person or an AI coding agent writes it. Each rule links to the page that explains it.

## Pinned releases

- Keep every `@inditextech/weave-*` package on the same release, and upgrade them together.
- Install the exact `konva` and `yjs` releases that the packages pin. They are peer dependencies, so npm does not choose them for you. The React package also needs a React `18.x` release from `18.2`. The [requirements](../requirements.md) page has the full list.
- Read the documentation of the release you installed, not the latest one. The [Weave.js Docs MCP](../weave-docs-mcp.md) does it for your agent.
- Do not use an API whose page is titled "(deprecated)". Use the replacement the page names, or ask the MCP for the deprecated list.

## One instance per canvas

- Create the Weave.js instance, its store and its renderer together, when the canvas mounts, and call `destroy()` when it unmounts. See [Weave](../../sdk/api-reference/weave/index.md).
- Destroying an instance destroys its store’s document, so never reuse a store. In React, create it inside the effect that starts Weave.js.
- Do not wrap the canvas in React StrictMode for now: in development it unmounts the canvas before Weave.js has started, and Weave.js 5.12 logs an error from `destroy()`.
- Pass a `renderer`. The React provider requires it.
- Wait for the instance to be running (`onInstanceStatus`) and the room loaded (`onRoomLoaded`) before reading or changing the state. See the [events](../../sdk/api-reference/weave/events.md).

## Register what you use

- Register the nodes, actions and plugins you need, and the ones they depend on. See [what each action needs registered](actions/index.md#what-each-action-needs-registered).
- Register one handler per node type. The Text node and the Text V2 node share the type `text`, so choose one.
- The stage, layer and group nodes are always registered.

## Change the state through the API

- Add, update and remove nodes with `addNode`, `updateNode` and `removeNode`, not by changing Konva nodes directly. See [the state API](../../sdk/api-reference/state-api/index.md).
- Group several changes into one transaction with `stateTransactional` and the methods that end in `NT`. A transaction is one undo step and one message to the other users.
- Subscribe to events with `addEventListener` and remove the listener with `removeEventListener` when your component unmounts.

## Stores and the browser

- Import a store from its `client` entry in the browser and from its `server` entry on the server. The `canvas` package is needed only on the server.
- To try Weave.js, start with the [Standalone store](stores/standalone-store.md): no backend.
- When the backend runs more than one instance, rooms need horizontal sync through Redis, which needs the optional `ioredis` package.

## Server-side rendering

- Set up a canvas backend before creating the instance, register every node type the room contains, and wait for the room and its images to load before exporting. See [Server-side rendering](server-side-rendering.md).

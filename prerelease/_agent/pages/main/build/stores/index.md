# Stores

Source: https://inditextech.github.io/weavejs/prerelease/main/build/stores/

![The Store is installed on both clients and each holds its own JSON model and a change goes from client A through the Transport to the Store backend and back through the Transport to client B and the other way around](https://inditextech.github.io/weavejs/prerelease/main/_images/stores/stores-index-poster-light.png)

## Introduction

A Store in Weave.js is a shared, real-time data layer that keeps all users in sync. It manages the state of the canvas, including nodes, user presence, and collaboration history—powered by Yjs under the hood.

Stores ensure that changes made by one user are instantly reflected for everyone else, and can be connected to different backends for persistence and network transport. They make building multiplayer experiences feel as seamless as building a single-user app.

Weave.js includes a set of built-in Stores, but you can also create your own to tailor functionality to your specific application needs. Specially if you want to use a particular transport.

## Available stores

Weave.js team maintain a set of **stores**, think of them as the core that:

- On the backend, manages the shared-state persistence, replication to other peers and handle the awareness events.
- On the frontend, provides a client so, users can connect to the backend and provide all the real-time sync needed to support a collaborative application.

This are the stores:

[WebSockets Store](websockets-store.md)

An store that uses WebSockets as its transport layer.

[Azure Web PubSub Store](azure-web-pubsub-store.md)

An store that uses Azure Web PubSub as its transport layer.

[Standalone Store](standalone-store.md)

A store with no network. A local single-user canvas in the browser, or a room rendered server-side to export an image.

> **Tip**
> The [weavejs-backend](https://github.com/InditexTech/weavejs-backend) and
> [weavejs-frontend](https://github.com/InditexTech/weavejs-frontend) showcase repositories are complete examples
> that use the WebSockets store.

## Choosing a store

Which store should you choose for your app? It depends on whether several users must collaborate and who hosts the backend.

| Store | Choose it when | You need to run |
| --- | --- | --- |
| [Standalone](standalone-store.md) | You want a single-user canvas with no network: a prototype, a local tool, a demo. Also to render a saved room on the server and export an image. | Nothing. There is no backend. State lives in memory. |
| [WebSockets](websockets-store.md) | Several users must work on the same canvas in real time and you want to host the backend yourself. | A Node.js server (Express) with `WeaveWebsocketsServer`. Room persistence is optional and yours to provide. To scale to several server instances you also need Redis and the optional `ioredis` package. |
| [Azure Web PubSub](azure-web-pubsub-store.md) | Several users must collaborate in real time and you want Azure to carry the transport. | An Azure Web PubSub resource and a Node.js server (Express) with `WeaveAzureWebPubsubServer`. |

To try Weave.js, start with the Standalone store: you get a working canvas with no backend. Moving to a collaborative store means passing a different store to the Weave.js instance and running its backend. The nodes, actions and plugins you registered stay the same. Plugins that show other users, such as the users pointers or the connected users, only make sense with a collaborative store.

## Custom Store

Developers can also build their own **store**, for example to use a custom transport to communicate the peers of their applications.

For this we provide an extension mechanism that allows to define your own store and use them on your application.

An store has two sides:

### Backend server

We don’t take an opinion on how to build the server-side of an store, mainly because they are too much dependant on the transport used.

You can take a look at the code for our provided stores, so you can learn by example how they work:

- [WebSockets store](https://github.com/InditexTech/weavejs/tree/main/code/packages/store-websockets/src/server) server code
- [Azure Web PubSub store](https://github.com/InditexTech/weavejs/tree/main/code/packages/store-azure-web-pubsub/src/server) server code

### Frontend client

In Weave.js a client for a Store is a class that extends the [WeaveStore](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/stores/store.ts) abstract class, and implements a set of methods that define the Store behavior.

> **Note**
> Access the Weave instance
>
> You can access Weave.js main instance via `this.instance`.

To build an store client, create a class that extends the [WeaveAcWeaveStoretion](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/stores/store.ts) abstract class, and implement the following methods:

#### connect

```ts
connect(): void
```

The `connect` method is called when an user tries to join a room.

#### disconnect

```ts
disconnect(): void
```

The `disconnect` method is called when an user leaves a room.

#### setAwarenessInfo

```ts
setAwarenessInfo(field: string, value: unknown): void
```

This method set awareness information, for example if you want to inform the metadata of an user that connected to the room, or to send the pointer information of that user to the other peers.

# Proposal

## Why

When a room has no stored data, every side that opens it builds its own initial state. Yjs treats these as concurrent writes to the same `weave` map keys, keeps one and deletes the other, including any node under it ([#1402](https://github.com/InditexTech/weavejs/issues/1402)).

The issue describes two server instances. The same happens with one server:

- The WebSockets and Azure Web PubSub client stores build the initial state on `connected`, before the first sync, when `initialRoomData` is `undefined`. In a simulation with the Yjs sync protocol, a client joining a room with content this way deleted that content in 989 of 2000 runs.
- A server with no stored data builds the room again while clients that hold its content stay connected. In simulation, their content was deleted in 240 of 500 runs when they synced it back.

Against a running WebSockets server, content was lost in 7 of 20 rooms joined by a client without room data, and in 9 of 20 rooms after a restart without stored data.

## What Changes

- Every side builds the default initial state identically, so Yjs merges the copies instead of choosing one.
- Server `initialState` functions that produce the same result on every run merge the same way. Other functions behave as today.
- An initial state built by a client never replaces room content, whether it is the default or a custom function, including in rooms stored by earlier versions.
- **BREAKING** (behaviour, not types): a custom `initialState` function receives a temporary document, not the room document, and can run more than once. Listeners attached to that document, and reads of its `guid`, no longer refer to the room document.
- The bytes of the default initial state are pinned by a test.
- The store documentation says what an `initialState` function must satisfy to merge, and that clients must be upgraded before servers.

Out of scope:

- Waiting for the first sync before a client builds the initial state. Without it, a node drawn before the first sync is still lost in a room stored by an earlier version.
- Redis horizontal sync not fetching from its peers the changes made before an instance loaded the room (added separately in #1409).
- The standalone store, which has a single document and no concurrent writer.

## Capabilities

### New Capabilities

- `store/initial-state`: how the initial state of a room is built, so that sides building it concurrently do not discard content.

### Modified Capabilities

None.

## Impact

- `code/packages/sdk`: new helpers that apply an initial state, one of them used by `WeaveStore.loadDefaultDocument`. `defaultInitialState` itself does not change.
- `code/packages/store-websockets`: `loadYDoc` uses the server helper.
- `code/packages/store-azure-web-pubsub`: `setupRoomInstance` uses the server helper.
- Public API: the SDK exports the server helper. No signature changes.
- Stored rooms: no migration.
- Rollout: a client that is not upgraded and passes no room data replaces the content of a room built by an upgraded server. Today it does so in about half of the cases. Upgrading clients first avoids it.
- Docs: the store and server pages that describe `initialState`.
- [#1407](https://github.com/InditexTech/weavejs/pull/1407) stops the Azure sync host from asking clients for their content when it built the room from the initial state. This change leaves it as it is.

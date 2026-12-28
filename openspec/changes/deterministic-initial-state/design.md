# Design

## Context

See `proposal.md` for the problem. What shapes the approach:

- A Yjs item is identified by `(clientID, clock)`. Two copies of the same update are one set of items, so applying both changes nothing.
- Of two concurrent writes to a map key, the one with the higher `clientID` wins and the other subtree is deleted. Session ids are random 32-bit numbers.
- Two different contents under the same `(clientID, clock)` are never reconciled: the copies stay different.
- The initial state is applied in three places: `WeaveStore.loadDefaultDocument` (WebSockets and Azure clients), `loadYDoc` (WebSockets server) and `setupRoomInstance` (Azure server). `loadDefaultDocument` is synchronous and runs in the browser.
- A server with no stored data builds a room again while clients still hold it. They give their content back on reconnecting, and on Azure also when the sync host asks for it (#1406).
- The store packages pin the exact SDK version.

## Goals / Non-Goals

**Goals:**

- Meet `specs/store/initial-state/spec.md` without changing any signature or stored data.

**Non-Goals:**

- Changing when a client builds its initial state.
- Changing `defaultInitialState`, or the standalone store, which calls its function on the document itself.

## Decisions

### Apply the initial state as an update built in a temporary document

The function runs on a new document whose `clientID` is chosen before any write, and the result is applied to the room document with `Y.applyUpdate`.

Alternatives:

- A distributed lock so one instance initialises: needs Redis, and covers neither Azure instances nor clients.
- Clients wait for the first sync and build only if the room is still empty: covers clients only, delays the first render by a round trip, and leaves the room unloaded if the sync never arrives.
- Layers as top-level shared types: breaks stored rooms.

### The clientID says which state prevails

```
 client custom   <   default    <   server custom        <   sessions, old rooms
 random in           2^20           2^20 + 1 + hash          random 32-bit
 [0, 2^20)                          in (2^20, 2^21]
```

- The default has one fixed id, on clients and servers, so their copies merge.
- A client's custom function is ranked below the default, so it cannot remove the content of a default room. It needs no determinism: a random low id per run never reuses an id for different content.
- A server's custom function is ranked above the default, so a client's default does not replace the server's layers. Its id is derived from its output, so equal outputs merge and different ones do not share an id.
- All three are below almost every random id, so stored rooms and live sessions prevail over a state built again.

Rejected: the default at id 0 with custom functions above it. A client's custom function then beats every default room, and wiped it in 500 of 500 simulated runs.

Rejected: a very high id for the default. It would protect new rooms from old clients, but a server that rebuilds a room whose clients still hold content (no persistence, restart) would delete that content every time.

### Server custom functions run twice and are compared

1. Run with a probe id, giving update A.
2. If A equals the default built with the probe id, apply the default at `2^20`. This covers functions that only call `defaultInitialState`.
3. Run with `2^20 + 1 + (fnv1a(A) % 2^20)`, giving update B.
4. If B equals A apart from the client id, apply B. Otherwise call the function on the room document, as today.

The comparison uses the structs and delete set from `Y.decodeUpdate`. Comparing `toJSON()` would miss text formatting and write order, and either would put different content under one id. The walk must not call `toJSON` on the decoded shared types, which makes Yjs log warnings.

FNV-1a is used because the code is synchronous; `crypto.subtle` is not.

A client custom function runs once, with its random low id. If its output equals the default built with the same id, the default is applied at `2^20` instead.

### Fall back to calling the function on the room document

When the function returns a thenable, or writes nothing to the temporary document. A rejection from the temporary run is caught and ignored; the run on the room document reports it. An exception thrown synchronously propagates, as today.

### The helpers wrap the whole function

`defaultInitialState` stays a plain function. If it applied a fixed-id update itself, a custom function that calls it and then adds nodes would merge the layers and keep one copy of the added nodes per instance.

The server helper is exported from the SDK. The client one is used by `loadDefaultDocument`.

### The Azure sync host is left as it is

#1407 made a host that built its room from the initial state send no request on its first connection. With the default state ranked below clients' old content and identical to their new content, asking would be safe again for the default, but not for a custom function that differs from the one the clients' room was built with. Changing it is left for a follow-up.

### The default's bytes are frozen

A test compares the default's update with a stored copy. If the default ever changes it needs a new id, between `2^20` and the server custom range.

## Risks / Trade-offs

- [A client that is not upgraded passes no room data and joins a room built by an upgraded server: its random id wins every time, against half of the time today] → Upgrade clients before servers; say so in the docs.
- [A node drawn before the first sync is lost in a room stored by an earlier version, or built by a server custom function] → Every time instead of half. The window is one round trip. Closing it needs the client to wait for the sync.
- [A custom function that used the room document itself: listeners, `guid`, existing content] → Document it in the store pages and the release notes.
- [A custom function that applies a stored update keeps its client ids, which outrank the default: passed by a client to a room built with the default, it replaces that room's content every time, against half of the time today] → Snapshots go through `fetchRoom` or `initialRoomData` as bytes. Say so in the docs.
- [A custom function with side effects runs twice, or three times on fallback] → Document it.
- [Two different server functions get the same id, about one chance in a million, and the copies never agree] → Accepted.
- [A server without stored data switches from the default to a custom `initialState` while clients still hold the old room: its state wins and their content is deleted every time, against half of the time today] → Needs both a configuration change and no stored data. Say so in the docs.
- [A server custom function that does not produce the same result on every run still collides when the room is built again] → As today.
- [A session or stored room has an id below `2^21`, about 0.05%, and loses] → Accepted.

## Migration Plan

No data migration. Upgrade clients first, then servers. Rolling back is safe: earlier versions read the new items as ordinary ones.

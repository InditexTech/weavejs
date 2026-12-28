# Design

## Context

`getHostConnection` decides from `_rooms`, which is filled at the end of the load, while `_roomsSyncHost` is filled in the middle. `createWebSocket` only resolves: when the socket closes before opening, the close handler schedules a new attempt and the first promise stays pending. Today a later call gets around that by building another host; once calls share one attempt, a pending promise would block the room until a restart.

## Goals / Non-Goals

**Goals:**
- One document and one host per room.
- No shared attempt that can stay pending because of the host connection.

**Non-Goals:**
- A timeout for `fetchRoom`, as in the WebSockets server.

## Decisions

### One pending promise per room
`getHostConnection` keeps the promise of the attempt in a map until it settles and hands it to every caller. It wraps the whole method, so a restart of a loaded host is shared too.

Alternative: register the room before the host connects. A second caller would get a URL for a room whose host is not listening yet.

### A socket that closes before opening rejects
Whether it reconnects depends on whether the host ever connected. A new host does not: its room is discarded, and a retry in the background would connect a host nobody tracks. A host that had connected keeps retrying, since clients may be waiting for it.

Alternative: keep retrying and resolve the first promise when a later attempt opens. The delay grows without a limit, so requests would hang for the length of an outage.

### Handshake time limit of 30 seconds
`ws` waits forever by default for the answer to the upgrade request.

### Failed loads are cleaned up in `setupRoomInstance`
The host is removed from the map and stopped, which destroys its document and awareness.

### Unloading and loading
`destroyRoomInstance` waits for a pending attempt, so it sees the whole room. `clientDisconnect` calls it directly instead of looking for a host first, which misses a room still being fetched. The last-connection path skips a room with a pending attempt: unloading it would hand the joining client a room without a host.

### Unload and connect take turns
The unload in progress is kept per room. `getHostConnection` waits for it before looking for a load, and the unload waits only for the load that was pending when it was asked for, so neither can wait for the other.

Alternative: cancel the unload when the room is asked for during the final persist. It suits the last-client path, not an explicit `destroyRoomInstance`.

### One socket per host, older attempts are void
Each attempt and `stop` increment a counter; events of a socket from an older attempt change nothing. `stop` alone could not reach a socket still connecting or a token still being fetched.

### A failed token fetch schedules the next attempt
There is no socket, so no close event to do it. The delay is capped at 30 seconds: uncapped, an outage of an hour left the next attempt more than half an hour away.

## Risks / Trade-offs

- [`fetchRoom` or `persistRoom` asking for its own room would now wait for itself] → Documented.
- [A URL issued just before the last connection left, and not used yet, can still point to an unloaded room] → Connections are tracked by the application, which does not know of it yet. Not addressed.

- [A negotiate route that does not handle a rejected `clientConnect` now gets rejections where the call used to hang] → Documented. `fetchRoom` failures already rejected.
- [A failed reconnection attempt now rejects, so it is logged as `Error reconnecting the sync host`] → The retry is unaffected.
- [`onWsReconnect` is no longer emitted for a host that never connected] → `onWsError` and `onWsClose` still are.
- [The last client leaves while a restart of the host is pending, so the room stays loaded] → It is unloaded when the next client leaves.
- [`fetchRoom` never settles and every later call waits for it] → Same as the WebSockets server; a load timeout is a separate decision.

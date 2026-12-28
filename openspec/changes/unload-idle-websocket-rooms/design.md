# Design

## Context

Each loaded room has one `setInterval` that persists it. `destroyWSConnection` would release a room but nothing calls it, and it removes the room from the cache before its final persist has finished. `doc.destroy()` already releases the connections, awareness and horizontal sync of a room.

## Goals / Non-Goals

**Goals:**
- No content is lost when storage works and reports its failures.
- No new timer.

**Non-Goals:**
- A configurable idle time.
- A close or shutdown method for the server.

## Decisions

### The sync tick decides
A tick that finds no connections notes how many times the room has been used and persists as usual. The next tick unloads the room if that number has not changed. An idle room therefore lives between one and two sync intervals.

Alternative: unload when the last connection closes. A room opened by `getRoomDocument`, or whose only client left during the load, never has that event, and a page reload would fetch the room again at once.

### Use is a counter on the document
`getYDoc` and every update not coming from horizontal sync increase it. A flag is not enough: a tick running during the final persist would set it back and let that persist unload a room that had just been used.

### Persist first, release after
The room leaves the cache only once its final persist has resolved and the counter is unchanged. Check and release run without an `await` between them, so no connection can fall in the gap. A connection that arrives during the persist gets the loaded room. This replaces `destroyWSConnection`.

Alternative: remove the room, then persist. A reconnection could load the old state and later write it over the new one.

### No final persist while another is running
An idle tick does nothing while a persist is unsettled, so an older snapshot cannot be written after the final one. Periodic persists of rooms in use are not serialised, so a `persistRoom` call that never settles does not stop them.

### A loading instance asks the others over Redis
Storage lags behind the instances that have the room by up to one interval. A change received afterwards depends on the missing ones, so Yjs keeps it pending, and every later change from that client with it, for as long as the room stays loaded. Unloading would turn this from a first-load problem into one on every reload.

The instance publishes its state vector on `weave:sync-request:<room>`, and each instance that has the room answers on the room channel with what that vector lacks. The request is sent once the room channel is subscribed, so the answer cannot be missed, and after the stored data has been applied. Clients are not made to wait for the answer: it reaches them as any other update.

Alternatives: not unloading rooms when horizontal sync is on would leave #1399 in the recommended production setup, and the first-load problem with it. Persisting more often only narrows the gap.

## Risks / Trade-offs

- [`persistRoom` catches its errors, so the server unloads an unsaved room] → Documented; the example and development servers no longer do it. `unloadIdleRooms: false` restores the old lifetime.
- [`fetchRoom` returns `null` on a read error and the empty board is written over the stored one] → Same.
- [Server code keeps the document for longer than a sync interval and edits it after the unload] → Documented: get the document again before editing.
- [`persistRoom` never settles for an idle room] → The room stays loaded, as today.
- [During a rolling update, instances of the earlier version do not answer a sync request] → A room loaded then can miss changes, as before. It recovers once it is unloaded and loaded again with every instance updated.
- [The loading instance also receives its own request] → It answers with deletions it already has, which changes nothing.

## Migration Plan

No steps for servers whose callbacks report errors and that do not keep the document. Others fix that or set `unloadIdleRooms: false`. Rolling back is setting the option or installing the previous version; stored data does not change.

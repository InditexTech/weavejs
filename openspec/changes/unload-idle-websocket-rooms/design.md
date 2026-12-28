# Design

## Context

Each loaded room has one `setInterval` that persists it. `destroyWSConnection` would release a room but nothing calls it, and it removes the room from the cache before its final persist has finished. `doc.destroy()` already releases the connections, awareness and horizontal sync of a room.

## Goals / Non-Goals

**Goals:**
- No content is lost when storage works and reports its failures.
- No new timer.

**Non-Goals:**
- A configurable idle time.
- Making horizontal sync ask other instances for the current state on load.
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

## Risks / Trade-offs

- [`persistRoom` catches its errors, so the server unloads an unsaved room] → Documented; the example and development servers no longer do it. `unloadIdleRooms: false` restores the old lifetime.
- [`fetchRoom` returns `null` on a read error and the empty board is written over the stored one] → Same.
- [Server code keeps the document for longer than a sync interval and edits it after the unload] → Documented: get the document again before editing.
- [`persistRoom` never settles for an idle room] → The room stays loaded, as today.
- [With horizontal sync, a reload reads storage that can be up to one interval behind the other instances, and does not ask them for what is missing] → The same happens today the first time an instance loads a room; unloading makes it happen more often. Out of scope.

## Migration Plan

No steps for servers whose callbacks report errors and that do not keep the document. Others fix that or set `unloadIdleRooms: false`. Rolling back is setting the option or installing the previous version; stored data does not change.

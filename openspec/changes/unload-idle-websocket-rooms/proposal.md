# Proposal

## Why

The WebSockets server never unloads a room (#1399). Every room ever opened stays in memory and is persisted on every sync tick until the process restarts, and with several instances a copy nobody uses can overwrite newer content.

## What Changes

- A room with no connections that nobody has used since the previous sync tick is persisted once more and unloaded.
- New server option `unloadIdleRooms`, `true` by default. `false` keeps a loaded room until the process ends, as before.
- Rooms are only unloaded when both `fetchRoom` and `persistRoom` are set.
- A room whose last persist fails stays loaded and is retried.
- The documented example and the development servers stop swallowing storage errors.
- With horizontal sync, an instance that loads a room asks the other instances for what storage does not have. Without this, the instance could stop receiving changes to the room, and unloading would expose it on every reload.

No signature or type is removed or changed, but behaviour changes for servers that set both callbacks:

- A document returned by `getRoomDocument` stops being synced or persisted once its room is unloaded.
- A `persistRoom` that catches its errors lets the server unload a room that was not saved.
- A `fetchRoom` that returns `null` on a read error can now overwrite stored content on any reload, not only after a restart.

## Capabilities

### New Capabilities

- `websockets-server/room-unloading`: when the WebSockets server releases a loaded room, and what it guarantees about its content.
- `websockets-server/horizontal-sync`: how an instance that loads a room catches up with the others.

### Modified Capabilities

## Impact

- `code/packages/store-websockets`: server, room persistence, tests, development servers.
- Docs: WebSockets server API page and server example.
- Server applications that keep the room document, or whose `persistRoom` or `fetchRoom` hide errors.

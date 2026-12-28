# Tasks

## 1. Unloading

- [x] 1.1 Add the `unloadIdleRooms` server option, `true` by default, and verify the server test covers the default and `false`
- [x] 1.2 Count the uses of a room and unload idle ones from the sync tick, replacing `destroyWSConnection`, and verify unit tests cover every scenario of the spec
- [x] 1.3 Run the package `verify` and lint and see them pass

## 2. Docs

- [x] 2.1 Make the server example and the development servers report storage errors, and verify they type check and a missing room still loads
- [x] 2.2 Document the option, unloading and the `persistRoom`, `fetchRoom` and `getRoomDocument` rules on the server API page, update the `AGENTS.md` ledger, and verify the docs build passes

## 3. Horizontal sync

- [x] 3.1 Make a loading instance ask the others for what it is missing, and verify a unit test fails without it and passes with it
- [x] 3.2 Document it on the server API page and verify the docs build passes

## 4. Integration

- [x] 4.1 Run the built server with a real `y-websocket` client: leave, wait for the unload, rejoin and receive the content
- [x] 4.2 Run two built instances with a real Redis: reload a room on one while the other edits it and receive every change

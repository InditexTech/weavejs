# Tasks

## 1. WebSockets store

- [x] 1.1 Add a test that runs a real server and the real store against a room with content; verify it fails before the change
- [x] 1.2 Initialise on the first sync if the room is empty; verify the unit tests cover the `specs/store-client/room-initialization/spec.md` scenarios that apply and that 1.1 passes

## 2. Azure Web PubSub store

- [x] 2.1 Add a test that runs the real store, sync client and sync host against a room with content; verify it fails before the change
- [x] 2.2 Emit `synced` from the sync client; verify with a client test
- [x] 2.3 Initialise on `synced`, after the IndexedDB cache, if the room is empty; verify the unit tests cover the spec scenarios, including the cache and room switching ones, and that 2.1 passes

## 3. Docs

- [x] 3.1 Document when `initialRoomData` is applied in both client store API pages; verify `npm run build` in `docs/` passes
- [x] 3.2 Add the documentation ledger row in `AGENTS.md`; verify it names the pages changed in 3.1

## 4. Integration

- [x] 4.1 Run the tests of both packages, `npm run build`, `npm run lint` and `openspec validate seed-room-after-sync --strict`; verify all pass

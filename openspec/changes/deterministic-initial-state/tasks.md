# Tasks

## 1. Setup

- [x] 1.1 Install dependencies and build in `code/`; verify `npm run build` and the tests of `sdk`, `store-websockets` and `store-azure-web-pubsub` pass before any change

## 2. SDK

- [x] 2.1 Write tests for every scenario of `specs/store/initial-state/spec.md` on two in-memory documents; verify the merge and client scenarios fail on the current behaviour
- [x] 2.2 Add the client helper and use it in `WeaveStore.loadDefaultDocument`; verify the client scenarios pass, including the room stored with random ids
- [x] 2.3 Add the server helper and export it from the SDK entries; verify the server, fallback and convergence scenarios pass, that a function calling only `defaultInitialState` gets the default's id, and that no Yjs warning is logged
- [x] 2.4 Add a test comparing the default's update with a stored copy; verify it fails when a layer is added to `defaultInitialState`

## 3. Server stores and docs

- [x] 3.1 Use the server helper in the WebSockets `loadYDoc`; verify with a test that two documents loaded for a new room merge
- [x] 3.2 Use the server helper in the Azure `setupRoomInstance`; verify with a test that two handlers loading a new room merge
- [x] 3.3 Document what an `initialState` function receives, what it must satisfy to merge, and that clients are upgraded before servers, in the WebSockets and Azure store and server pages; verify `npm run build` in `docs/` passes
- [x] 3.4 Add the documentation ledger row for those pages in `AGENTS.md`; verify it names the pages changed in 3.3

## 4. Integration

- [x] 4.1 With a running WebSockets server, join a room with content from a client that passes no room data, several times; verify the content stays each time, and that it does not before the change
- [x] 4.2 Restart a WebSockets server that has no stored data while a client with content stays open, several times; verify the content stays each time
- [x] 4.3 Run `npm run lint`, the type check and `openspec validate deterministic-initial-state --strict`; verify all pass

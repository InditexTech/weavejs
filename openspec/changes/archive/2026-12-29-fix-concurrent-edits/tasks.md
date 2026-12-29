# Tasks

Paths are relative to `code/packages/sdk/src` unless they start with `docs/`.

## 1. Unchanged lists

- [x] 1.1 Open a GitHub issue labelled `bug` for saves that discard another user's list (title: "Moving a node while someone else edits its text or points can lose their edit"), after the user confirms, and verify its number is recorded in `proposal.md`.
- [x] 1.2 Add tests to `managers/__tests__/state.test.ts` with two documents that sync after both write: move and change points, move and change blocks, move and add an erasure, move a container with a changed child, save own metadata while a list changes. Verify they fail before 1.3.
- [x] 1.3 Leave unchanged arrays alone in `updateYjsMapFromObject` (`managers/state.ts`), and verify the tests of 1.2 pass, together with tests that a nested change in an array is saved and that a save without changes sends no update.

## 2. Guide storage

- [x] 2.1 Add `plugins/nodes-snapping/nodes-snapping.guides-storage.ts` with fixed-id creation of the map and the lists, and verify with two documents that concurrent creation merges, that a list deleted and created again is usable and that the collision fallback stores the value.
- [x] 2.2 Add the add, update, remove and remove-container operations, and verify with two documents every scenario of `specs/guides/persistence/spec.md` about concurrent changes and data saved by earlier versions, including guides stored as JSON text.
- [x] 2.3 Verify that a test with random add, move and delete operations from three documents, synced at random, ends with no lost guide, no returned guide and identical documents.

## 3. Plugin

- [x] 3.1 Use the storage operations from `nodes-snapping.custom-guides.ts` instead of `persistGuides()` and `saveMetadata()`, drop empty lists when loading, and verify the updated tests in `__tests__/nodes-snapping.custom-guides.test.ts` pass.
- [x] 3.2 Keep guides with `persist: false` when the room metadata changes, dropping those of a removed container, and verify with a test for each of the two scenarios.
- [x] 3.3 Correct the default of `persistence.enabled` in `docs/src/modules/sdk/pages/api-reference/plugins/nodes-snapping.adoc`, state there what happens with concurrent changes, add the ledger rows in the root `AGENTS.md`, and verify the docs build passes.

## 4. Integration

- [x] 4.1 Run the tests, lint and type check of the `sdk` package and verify they pass.
- [x] 4.2 With a local websockets room, verify in two browsers (one offline while both change things) that guides added, moved and deleted are all kept, and that a moved text keeps the other user's typing.

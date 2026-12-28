# Spec Delta

## Purpose

Defines when the WebSockets server releases a loaded room from memory, and what it guarantees about the content of that room.

## ADDED Requirements

### Requirement: An idle room is persisted and unloaded
When both `fetchRoom` and `persistRoom` are set, the server SHALL persist and then unload a room that has had no connections and no use for at least one sync interval. An unloaded room MUST NOT be persisted again, and the next use MUST load it again.

#### Scenario: Last client leaves
- **WHEN** the last client of a room disconnects and nothing uses the room afterwards
- **THEN** `persistRoom` receives the latest content of the room
- **AND** the room is unloaded and `persistRoom` is not called for it again

#### Scenario: Client leaves before the connection is accepted
- **WHEN** the only client of a room disconnects while the room is loading
- **THEN** the room is unloaded

#### Scenario: Joining an unloaded room
- **WHEN** a client connects to a room that was unloaded
- **THEN** `fetchRoom` is called again and the client receives the stored content

#### Scenario: Horizontal sync
- **WHEN** a room is unloaded on a server with horizontal sync
- **THEN** the server unsubscribes from the channels of that room

### Requirement: A room in use stays loaded
The server SHALL NOT unload a room that has a connection. A connection, a `getRoomDocument` call or a change made by the server application MUST keep the room loaded for at least one more sync interval, also while its last persist is running. Changes received from other instances through horizontal sync do not count as use.

#### Scenario: Client joins while the room is being persisted for unloading
- **WHEN** a client connects while the last persist of an idle room is running
- **THEN** the client is served from the loaded room
- **AND** `fetchRoom` is not called again

#### Scenario: Server code edits the document
- **WHEN** the server application changes the document of a room with no connections
- **THEN** the change is persisted before the room is unloaded

#### Scenario: Change from another instance
- **WHEN** a room with no connections only receives changes through horizontal sync
- **THEN** the room is unloaded

### Requirement: A room that cannot be saved stays loaded
The server SHALL NOT unload a room unless its last persist succeeded, and MUST NOT unload it while an earlier persist of that room has not settled.

#### Scenario: persistRoom rejects
- **WHEN** `persistRoom` rejects for an idle room
- **THEN** the room stays loaded and is persisted again on a later tick
- **AND** it is unloaded after a persist succeeds

#### Scenario: A persist takes longer than the sync interval
- **WHEN** a persist of a room is still running when the room is found idle
- **THEN** the server waits for it before persisting the room for the last time

### Requirement: Unloading can be turned off
The server SHALL keep loaded rooms until the process ends when `unloadIdleRooms` is `false`, or when `fetchRoom` or `persistRoom` is not set.

#### Scenario: Turned off
- **WHEN** `unloadIdleRooms` is `false` and a room has no connections
- **THEN** the room stays loaded and keeps being persisted

#### Scenario: Room that only lives in memory
- **WHEN** `fetchRoom` or `persistRoom` is not set and a room has no connections
- **THEN** the room stays loaded with its content

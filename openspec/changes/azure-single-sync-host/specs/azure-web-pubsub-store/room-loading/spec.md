# Spec Delta

## Purpose

Defines how the Azure Web PubSub server loads and unloads a room for the calls that need it, and what those calls get when loading is slow or fails.

## ADDED Requirements

### Requirement: A room has one sync host per server instance
The server SHALL set up one document and one sync host per room, however many calls need the room while it is loading.

#### Scenario: Several clients during one load
- **WHEN** `clientConnect` is called several times for a room that is being loaded
- **THEN** `fetchRoom` is called once and one sync host is connected
- **AND** every call resolves after the host has connected

#### Scenario: Server code and a client during one load
- **WHEN** `getRoomDocument` and `clientConnect` are called for a room that is not loaded
- **THEN** the document returned is the one the sync host synchronizes

#### Scenario: Several calls while the host is restarted
- **WHEN** several calls find a loaded room whose host is neither connected nor reconnecting
- **THEN** the host is started once

### Requirement: A failed load is reported and not remembered
When a room cannot be loaded, every call waiting for it SHALL reject, nothing of the failed load SHALL be kept or retried, and the next call MUST load the room again.

#### Scenario: The sync host cannot connect
- **WHEN** the connection of a new sync host closes before it opens
- **THEN** the waiting calls reject
- **AND** no room is listed as loaded and no reconnection is scheduled

#### Scenario: Loading again after a failure
- **WHEN** a room failed to load and a later call succeeds in loading it
- **THEN** the later call gets a room with a connected sync host

### Requirement: A connection attempt always ends
Each attempt of the sync host to connect SHALL succeed or fail; an opening handshake that gets no answer MUST fail after a time limit. A host that had connected SHALL keep reconnecting after a failed attempt.

#### Scenario: A connected host cannot be restarted
- **WHEN** a host that had connected is started again and its connection closes before it opens
- **THEN** the waiting calls reject
- **AND** the host schedules another attempt

### Requirement: Unloading a room that is loading
Unloading asked for by the application SHALL wait for the load to end and then unload the room. Unloading triggered by the last client leaving SHALL NOT apply to a room that is loading.

#### Scenario: clientDisconnect during a load
- **WHEN** `clientDisconnect` is called while the room loads
- **THEN** once loaded, the room is persisted, its sync host stopped and the room unloaded

#### Scenario: Last client leaves during a load
- **WHEN** the disconnection of the last client of a room is processed while the room loads
- **THEN** the room stays loaded with its sync host

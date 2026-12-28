# Spec Delta

## Purpose

Defines how the WebSockets server loads a room for connecting clients, and what those clients get when loading is slow or fails.

## ADDED Requirements

### Requirement: The room is loaded before the connection is accepted
The server SHALL accept a WebSocket connection for a room only once that room is loaded. Every accepted client MUST receive the content of the room, however long loading took.

#### Scenario: First client of a room that is slow to load
- **WHEN** the first client connects to a room whose `fetchRoom` takes a while to resolve
- **THEN** the connection is accepted after the room has loaded
- **AND** the client receives the stored content

#### Scenario: Several clients during one load
- **WHEN** several clients connect to a room that is being loaded
- **THEN** `fetchRoom` is called once
- **AND** every client receives the stored content

#### Scenario: Denied connection
- **WHEN** `performUpgrade` returns `false`
- **THEN** the server answers `401 Unauthorized` without loading the room

### Requirement: A client leaving before the connection is accepted does not stop the server
The server SHALL keep running when a client resets its connection while the server is still deciding on it or loading its room.

#### Scenario: Reset while performUpgrade is pending
- **WHEN** a client resets the connection before `performUpgrade` resolves
- **THEN** the server logs the socket error and keeps running

#### Scenario: Reset while the room loads
- **WHEN** a client resets the connection while its room is loading
- **THEN** the server logs the socket error and keeps running

### Requirement: A failed load is reported to the client and not remembered
When a room cannot be loaded, the server SHALL answer the connection with `503 Service Unavailable`, keep nothing of the failed load, and keep running. The next connection MUST load the room again.

#### Scenario: fetchRoom fails once
- **WHEN** `fetchRoom` rejects for a connection and succeeds afterwards
- **THEN** the first connection is answered with `503 Service Unavailable`
- **AND** the next connection calls `fetchRoom` again and receives the content

#### Scenario: Stored data or initial state cannot be applied
- **WHEN** applying the stored data or building the initial state throws
- **THEN** the connection is answered with `503 Service Unavailable`
- **AND** no partially loaded room is served or persisted afterwards

#### Scenario: Application does not handle unhandled rejections
- **WHEN** a room fails to load in a process with Node.js default settings
- **THEN** the process keeps running

### Requirement: A failed load releases what it acquired
A failed load SHALL NOT leave timers or horizontal sync subscriptions behind.

#### Scenario: Failure with horizontal sync enabled
- **WHEN** a room fails to load after it subscribed to its horizontal sync channels
- **THEN** the server unsubscribes from them and stops listening for its messages

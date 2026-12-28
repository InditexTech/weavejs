# Spec Delta

## Purpose

Defines how the Azure Web PubSub store converges after the sync host, the server's connection to a room, disconnects and reconnects, so that no edit is lost or half applied.

## ADDED Requirements

### Requirement: Host recovers the edits it missed
After the sync host reconnects, the server document SHALL contain every edit that connected clients made while the host was disconnected, and SHALL apply their later edits.

#### Scenario: Value overwritten during the outage
- **WHEN** a client overwrites a property while the host is disconnected and the host reconnects
- **THEN** the server document and the other clients hold the new value, and the property is never missing

#### Scenario: Content added during the outage
- **WHEN** a client adds a node while the host is disconnected and the host reconnects
- **THEN** the node is in the server document and on the other clients, without any client reconnecting

#### Scenario: Edits after the outage
- **WHEN** the client that missed edits changes the document again after the host is back
- **THEN** the server applies that change and has no pending updates

### Requirement: A client that connected during an outage receives the room
A client that connects while the sync host is disconnected SHALL receive the room's content once the host reconnects, without reconnecting itself.

#### Scenario: Join while the host is away
- **WHEN** a client connects while the host is disconnected and the host reconnects
- **THEN** the client has the content of the room

#### Scenario: Synced clients are not asked twice
- **WHEN** a client that already received the room sees the host's room-wide sync request
- **THEN** it answers the host and does not request the room again

### Requirement: Server changes made while disconnected reach the clients
Changes made to the server document while the sync host is disconnected SHALL be sent to the clients when it reconnects.

#### Scenario: Server-side edit during an outage
- **WHEN** server code changes the room document while the host is disconnected and the host reconnects
- **THEN** the connected clients apply that change

#### Scenario: Nothing changed
- **WHEN** the document did not change while the host was disconnected
- **THEN** the host sends no document content on reconnect

### Requirement: A room built from the initial state leaves clients' content alone
A sync host whose document was built from the initial state, because the room had no stored data, SHALL NOT request the content of connected clients until it reconnects.

#### Scenario: Room rebuilt with no stored data
- **WHEN** a server builds a room from the initial state while a client with content is connected
- **THEN** the client keeps its content

#### Scenario: Room rebuilt from stored data
- **WHEN** a server builds a room from stored data while a connected client has edits the data lacks
- **THEN** the server document receives those edits

#### Scenario: Reconnection of a room built from the initial state
- **WHEN** the host of such a room reconnects
- **THEN** it recovers the edits its clients made while it was disconnected

### Requirement: One sync request and one awareness state on connect
On connect, a client SHALL send the sync request once and SHALL send its local awareness state, if it has one, as a valid awareness message.

#### Scenario: Client connects
- **WHEN** a client connects to a room
- **THEN** the host receives one sync request from it and reports no error on the room document

#### Scenario: Client with awareness state
- **WHEN** a client that has local awareness state connects
- **THEN** the host holds that state for the client

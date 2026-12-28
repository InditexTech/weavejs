# Spec Delta

## Purpose

Defines when a client store that syncs with a server writes an initial state into a room, so that joining a room never removes its content.

## ADDED Requirements

### Requirement: Joining a room keeps its content
A client store SHALL NOT write an initial state into a room before it has received the room from the server.

#### Scenario: A client without room data joins a room with content
- **WHEN** a client passes no room data and joins a room that has nodes
- **THEN** every node remains on the client and on the server

#### Scenario: A client function joins a room with content
- **WHEN** a client passes a function as room data and joins a room that has content
- **THEN** the function does not run and the content remains

#### Scenario: The connection opens
- **WHEN** the connection of a client without room data opens and the room has not arrived yet
- **THEN** the client has written nothing to the room

### Requirement: An empty room is initialised once
When the room is still empty after the first sync, the client store SHALL write the initial state, and SHALL NOT write it again when the connection is lost and recovered.

#### Scenario: Empty room without room data
- **WHEN** a client passes no room data and the room is empty after the first sync
- **THEN** the room holds the default initial state on the client and on the server

#### Scenario: Empty room with a function
- **WHEN** a client passes a function and the room is empty after the first sync
- **THEN** the function runs once and the room holds what it wrote

#### Scenario: Reconnection
- **WHEN** a client reconnects after the first sync
- **THEN** no initial state is written

### Requirement: Room data passed as bytes is applied when the connection opens
A client store given the room data as bytes SHALL apply it when the connection opens, and SHALL NOT write a default initial state on top of it.

#### Scenario: Bytes of the stored room
- **WHEN** a client passes the stored data of a room as bytes
- **THEN** the client holds that content as soon as the connection opens

### Requirement: Cached content counts as room content
A client store with a local cache SHALL wait for the cached content before it decides that a room is empty.

#### Scenario: Cached room and an empty server
- **WHEN** the local cache holds content for the room and the server sends an empty room
- **THEN** no initial state is written and the cached content remains

#### Scenario: Cache stored under a custom name
- **WHEN** the cache uses a database name other than the room id
- **THEN** its content counts in the same way

### Requirement: Switching rooms initialises the new room by the same rules
A client store that switches rooms SHALL apply these rules to the new room, and SHALL NOT write into it because of an event of the previous one.

#### Scenario: Switch to a room with content
- **WHEN** a client switches to a room that has content without passing room data
- **THEN** that content remains and no initial state is written

#### Scenario: Switch before the previous room was initialised
- **WHEN** a client switches rooms while the previous room is still waiting to be initialised
- **THEN** nothing is written into the new room on behalf of the previous one

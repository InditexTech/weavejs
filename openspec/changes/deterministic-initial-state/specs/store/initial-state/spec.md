# Spec Delta

## Purpose

Defines how the initial state of a room is built, so that the server instances and clients that build it at the same time do not discard each other's content.

## ADDED Requirements

### Requirement: Copies of the default initial state merge
When several sides build the default initial state of the same room, the system SHALL merge them into one, keeping every node added under any of the copies.

#### Scenario: Two server instances open a new room
- **WHEN** two server instances build the default initial state of the same room, a node is added on each, and the two exchange their changes
- **THEN** both hold one set of default layers containing both nodes

#### Scenario: A client draws before the first sync of a new room
- **WHEN** a client builds the default initial state of a room whose server built it too, and adds a node before the first sync
- **THEN** after the sync the node is in the room on both sides

### Requirement: Copies of a deterministic server initial state merge
When several server instances use a synchronous `initialState` function that produces the same result on every run, the system SHALL merge their copies without duplicating what the function adds.

#### Scenario: Custom layers and a node on two instances
- **WHEN** two instances build a room with a function that adds an extra layer and a node with a fixed id, and they exchange their changes
- **THEN** both hold that layer once and that node once

#### Scenario: A function that calls the default and adds to it
- **WHEN** the function calls `defaultInitialState` and then adds a node with a fixed id
- **THEN** two instances end with the default layers once and that node once

### Requirement: A client's initial state does not replace room content
An initial state built by a client SHALL NOT remove content already in the room, whether it is the default or a synchronous custom function that writes its content itself, and whether the room was built by this version or stored by an earlier one. A function that applies a stored update keeps the client ids of that update, which this requirement does not cover.

#### Scenario: A client without room data joins a room with content
- **WHEN** a client passes no room data and syncs with a room that has nodes
- **THEN** every node remains on the client and on the server

#### Scenario: A client function that differs from the server's
- **WHEN** a client passes a function that builds different layers than the server did, and syncs
- **THEN** the room keeps the server's layers and their nodes

#### Scenario: A room stored by an earlier version
- **WHEN** a client passes no room data and syncs with a room stored before this change
- **THEN** the stored content remains

### Requirement: A room built again keeps the clients' content
When a server builds a room with the default initial state because it has no stored data, content that connected or reconnecting clients hold for that room SHALL NOT be removed when they sync it.

#### Scenario: Server restart without stored data
- **WHEN** a server restarts with no stored data and builds the default initial state, and a client that holds content reconnects
- **THEN** every node is in the room on both sides

#### Scenario: Clients hold a room built by an earlier version
- **WHEN** the content the client holds was built on an initial state from before this change
- **THEN** that content remains

### Requirement: A server's custom initial state prevails over a client's
When a server built a room with a custom `initialState` function, the system SHALL keep that state over any initial state a client built.

#### Scenario: Client default against a custom server room
- **WHEN** a client builds the default initial state and syncs with a room built by a custom server function
- **THEN** both sides hold the server's layers

### Requirement: Initial states that differ still converge
Sides whose initial states differ SHALL converge on the same content.

#### Scenario: Function with random ids
- **WHEN** two instances use a function that generates random ids, and they exchange their changes
- **THEN** both hold the same content

#### Scenario: Two different functions
- **WHEN** two instances use functions that build different layers
- **THEN** after exchanging changes both hold the same content

#### Scenario: Asynchronous function
- **WHEN** an `initialState` function writes to its document after an `await`
- **THEN** what it writes reaches the room

### Requirement: What an initial state function receives
The system SHALL give an `initialState` function an empty document that is not necessarily the room document, and MAY run the function more than once.

#### Scenario: Room built from a custom function
- **WHEN** a server builds a new room with a custom function
- **THEN** the room holds what the function wrote to the document it received

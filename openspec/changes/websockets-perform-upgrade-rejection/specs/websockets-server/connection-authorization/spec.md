# Spec Delta

## Purpose

Defines how the WebSockets server answers a connection according to the outcome of the application's `performUpgrade`.

## ADDED Requirements

### Requirement: A failed authorization check refuses the connection
When `performUpgrade` rejects, the server SHALL answer the connection with `503 Service Unavailable`, log the error and keep running. It MUST NOT accept the connection or load its room.

#### Scenario: performUpgrade rejects
- **WHEN** `performUpgrade` rejects for a connection
- **THEN** the server answers `503 Service Unavailable`
- **AND** the connection is not accepted and the room is not loaded

#### Scenario: Application does not handle unhandled rejections
- **WHEN** `performUpgrade` rejects in a process with Node.js default settings
- **THEN** the process keeps running

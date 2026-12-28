# Spec Delta

## Purpose

Defines how a WebSockets server instance that loads a room catches up with the other instances that already have it, when horizontal sync is enabled.

## ADDED Requirements

### Requirement: A loading instance receives what storage does not have
With horizontal sync enabled, an instance that loads a room SHALL get from the other instances that have the room the changes its stored data lacks, and MUST receive the changes made after them.

#### Scenario: Room reloaded while another instance is editing it
- **WHEN** an instance loads a room that another instance changed since it was last persisted
- **THEN** its clients receive those changes
- **AND** its clients receive the changes made afterwards

#### Scenario: Instances of an earlier version
- **WHEN** the other instances run a version that does not answer
- **THEN** the room is served with its stored data, as before

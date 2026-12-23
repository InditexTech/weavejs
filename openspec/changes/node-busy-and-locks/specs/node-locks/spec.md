# Spec Delta

## Purpose

Lets users and apps hold nodes while they work on them, so that neither the same user nor a collaborator changes them in the meantime.

## ADDED Requirements

### Requirement: Several locks per user
A user SHALL be able to hold locks on different nodes at the same time. A lock request SHALL fail only when one of its nodes is already locked, and it SHALL then lock none of them and return `null`.

#### Scenario: Two jobs
- **WHEN** a user holds a lock on image A and asks for a lock on image B
- **THEN** both locks are held

#### Scenario: Partial conflict
- **WHEN** a request names a free node and a locked node
- **THEN** it returns `null` and the free node stays free

### Requirement: Each lock is released on its own
Releasing a lock SHALL not release other locks. The interactions of the SDK (drag, transform, editing, crop) SHALL release only the locks they took.

#### Scenario: Drag during a job
- **WHEN** a user drags node B while holding a lock on node A
- **THEN** the lock on A is still held after the drag

#### Scenario: Release without arguments
- **WHEN** `releaseMutexLock()` is called
- **THEN** only the lock taken with `setMutexLock` is released, and locks taken with a handle and busy nodes stay

### Requirement: Busy nodes
The system SHALL let an app mark nodes as busy and give it a handle that releases them. A busy node SHALL NOT be selectable, hoverable, movable, transformable, croppable, flippable, alignable or deletable from the canvas, by pointer, keyboard or context menu, by any user. Changes made through the API SHALL still apply.

#### Scenario: Own busy node
- **WHEN** a user marks a selected image busy
- **THEN** it is deselected and cannot be selected until released

#### Scenario: Kept selection
- **WHEN** a user marks a selected image busy with `keepSelected`
- **THEN** it stays selected without transformer handles, and cannot be moved or deleted

#### Scenario: Busy child of a frame
- **WHEN** a user moves or deletes a frame or group that holds a busy node
- **THEN** the move or delete does not happen

#### Scenario: Crop or drag already open
- **WHEN** a node becomes busy while it is being cropped or dragged
- **THEN** the crop is cancelled, or the drag ends where it is

### Requirement: Apps can ask whether a node is busy
The system SHALL tell whether a node is busy, for any user, and SHALL emit an event when that changes.

#### Scenario: Toolbar button
- **WHEN** a node becomes busy
- **THEN** the event is emitted and `isNodeBusy` answers true until released

#### Scenario: App writes the result
- **WHEN** the app updates a busy node through the API
- **THEN** the update applies and the node stays busy

### Requirement: Collaborators see locks
Locks and busy nodes SHALL be sent to the other users, SHALL not be saved in the shared state, and SHALL be dropped when the user disconnects. A client of an earlier version SHALL still see at least one lock of each user.

#### Scenario: Disconnect
- **WHEN** a user with two busy nodes leaves
- **THEN** both are free for the others

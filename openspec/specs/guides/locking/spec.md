# guides/locking Specification

## Purpose
Defines how a user can lock the custom guides so they are not changed by accident.

## Requirements

### Requirement: The lock is a local setting
There SHALL be one lock for all custom guides, off by default. It SHALL NOT be saved in the shared document or sent to other users. It SHALL be possible to set and read it before the plugin or any guide has loaded, and it SHALL be kept when the plugin initializes again.

#### Scenario: Set before start
- **WHEN** the lock is set before the instance starts
- **THEN** guides are locked as soon as they appear

#### Scenario: Change reported
- **WHEN** the lock changes
- **THEN** an event carries the new value, and setting the same value again emits nothing

### Requirement: Locked guides cannot be changed by the user
While locked, custom guides SHALL stay visible and elements SHALL snap to them. The user SHALL NOT be able to select, drag, move with the arrow keys, edit, delete or duplicate them. A locked guide SHALL NOT take a click or drag meant for an element under it. Static guides SHALL be unchanged.

#### Scenario: Element under a guide
- **WHEN** the user clicks or drags an element where a locked guide crosses it
- **THEN** the element is selected or moved and the guide is unchanged

#### Scenario: Hover
- **WHEN** the pointer is over a locked guide
- **THEN** its position is shown

#### Scenario: Adding guides
- **WHEN** a guide is added from a ruler, the guide tool or a paste while locked
- **THEN** it is added and locked

#### Scenario: Other changes
- **WHEN** the application or another user saves, moves or deletes a guide
- **THEN** the change applies

### Requirement: Locking ends what is in progress
Turning the lock on SHALL clear the selected guide and cancel a pressed or dragged guide without saving, moving, creating or deleting any guide.

#### Scenario: Locked during a drag
- **WHEN** the lock is set while a guide or its copy is dragged
- **THEN** the guide is drawn where it was, nothing is written and releasing the pointer does nothing

### Requirement: A drag attempt is reported
When the user drags on empty canvas starting on a locked guide, the system SHALL emit one event per gesture with the guide id, its container and the pointer position. A click, a drag on an element, a pan or a drawing tool SHALL NOT emit it.

#### Scenario: Drag on empty canvas
- **WHEN** the user presses on a locked guide and moves the pointer
- **THEN** the event is emitted once

#### Scenario: Plain click
- **WHEN** the user presses and releases without moving
- **THEN** no event is emitted

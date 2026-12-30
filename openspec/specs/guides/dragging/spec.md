# guides/dragging Specification

## Purpose

Defines how a drag on a guide behaves while the document or the view changes, and when the drag writes its result.

## Requirements

### Requirement: A drag lasts until the user releases it
A change to the document, made by this user or another, SHALL NOT end a drag on a guide or stop one from starting after the guide is pressed. The dragged guide SHALL stay under the pointer, and releasing it SHALL place it where it is shown.

#### Scenario: Another user changes the board during a drag
- **WHEN** a user is dragging a guide and another user changes something else on the board
- **THEN** the drag continues and nothing is saved until the release

#### Scenario: A change between the press and the first movement
- **WHEN** a user presses a guide, the board changes and the user then moves the pointer
- **THEN** the guide is dragged

#### Scenario: Another user moves the same guide
- **WHEN** another user moves the guide a user is dragging
- **THEN** the dragged guide stays under the pointer and the position where it is released is saved

#### Scenario: The view moves during a drag
- **WHEN** the canvas is panned or zoomed while a guide is dragged
- **THEN** the drag continues

#### Scenario: A copy being dragged
- **WHEN** the board changes while a user drags a copy of a guide
- **THEN** the drag continues and releasing it creates the copy

### Requirement: A drag the user did not release writes nothing
When a drag on a guide ends for any reason other than the user releasing it, the system SHALL NOT save, move, create or delete any guide because of that drag.

#### Scenario: The guides are hidden during a drag
- **WHEN** the guides of a canvas or frame are hidden while one of them is dragged
- **THEN** the guide keeps the position it had before the drag

#### Scenario: Interrupted over a ruler
- **WHEN** a drag ends without a release while the pointer is over a ruler
- **THEN** the guide is not deleted

### Requirement: Deleting the dragged guide ends the drag
When the guide being dragged is deleted, by another user or because its frame is deleted, the system SHALL remove it from view at once, end the drag and leave the guide deleted.

#### Scenario: Deleted by another user
- **WHEN** another user deletes the guide a user is dragging
- **THEN** the line disappears and releasing the pointer creates no guide

#### Scenario: Its frame is deleted
- **WHEN** another user deletes the frame of the guide being dragged
- **THEN** the line disappears and no guide is saved

### Requirement: Frame guides follow their frame
When another user moves or resizes a frame, its guides SHALL be drawn at their place in the frame as it is now shown.

#### Scenario: Frame moved
- **WHEN** another user moves a frame that has guides
- **THEN** the guides move with it without any further action from this user

#### Scenario: Frame moved while one of its guides is dragged
- **WHEN** another user moves the frame while a user drags one of its guides
- **THEN** the drag continues and the guide is saved where it is released, relative to the frame's new position

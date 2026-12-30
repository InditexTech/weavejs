# measure-node/parenting Specification

## Purpose
Decides whether a measure belongs to a frame or to the main layer, so a frame never clips part of a measure when it is created or edited.

## Requirements

### Requirement: A new measure joins a frame only when it fits
On creation, the measure SHALL belong to the innermost frame whose body contains everything the measure draws (lines, dots and text, edges included), and to the main layer when there is none. Its position on the canvas SHALL be the same either way.

#### Scenario: Fits inside a frame
- **WHEN** a measure and its text are completely inside a frame
- **THEN** it is a child of that frame

#### Scenario: Crosses the frame edge
- **WHEN** both points are inside a frame and the separated line or text falls outside it
- **THEN** the measure is on the main layer and fully visible

#### Scenario: Along a frame edge
- **WHEN** a two-click measure is made between two corners of a frame
- **THEN** it is on the main layer

#### Scenario: Nested frames
- **WHEN** the measure fits in two nested frames
- **THEN** it belongs to the inner one

### Requirement: The container is checked again after an edit
After an endpoint handle or the separation handle is released, or the measure is flipped, the system SHALL apply the same rule again, moving the measure into or out of a frame as needed. The measure SHALL stay selected, and one undo SHALL revert both the edit and the move.

#### Scenario: Dragged outside the frame
- **WHEN** the separation of a measure inside a frame is dragged past the frame edge
- **THEN** on release the measure moves to the main layer and stays selected

#### Scenario: Dragged into a frame
- **WHEN** an edit leaves a main layer measure completely inside a frame
- **THEN** on release it becomes a child of that frame

#### Scenario: Undo
- **WHEN** an edit moved a measure to another container and the user undoes once
- **THEN** the measure has its previous geometry and container

#### Scenario: Remote edit
- **WHEN** a measure edited by another user arrives through the shared state
- **THEN** this client does not move it

### Requirement: Grouped and frame changes do not move a measure
The system SHALL NOT take a measure out of a group, and SHALL NOT check the container again when a frame is moved or resized.

#### Scenario: Measure in a group
- **WHEN** an endpoint of a measure inside a group is edited
- **THEN** the measure stays in the group

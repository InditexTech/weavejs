# Spec Delta

## Purpose

Defines which guides a room keeps when several users add, move and delete guides, including at the same moment, and what happens to guides that are not persisted.

## ADDED Requirements

### Requirement: Guides added at the same moment are all kept
When several users add persisted guides before receiving each other's changes, the system SHALL keep every one of them.

#### Scenario: Two guides on a canvas that already has guides
- **WHEN** two users each add a guide to the canvas and then exchange their changes
- **THEN** both users have both guides

#### Scenario: The first guides of a room
- **WHEN** two users each add a guide to a room that has no guides and then exchange their changes
- **THEN** both users have both guides

#### Scenario: The first guides of a frame
- **WHEN** two users each add the first guide of the same frame and then exchange their changes
- **THEN** both users have both guides

### Requirement: A change affects only its own guide
Adding, moving or deleting a guide SHALL NOT revert a change another user made to a different guide at the same moment.

#### Scenario: Two guides moved
- **WHEN** one user moves a guide and another moves a different guide before either receives the other's change
- **THEN** both users have both guides in their new positions

#### Scenario: A guide is added while another is deleted
- **WHEN** one user adds a guide and another deletes a different guide before either receives the other's change
- **THEN** both users have the new guide and neither has the deleted one

#### Scenario: The last guide of a frame is deleted while another is added
- **WHEN** one user deletes the only guide of a frame and another adds a guide to that frame before either receives the other's change
- **THEN** both users have the new guide and neither has the deleted one

### Requirement: A deletion wins over a move of the same guide
When one user deletes a guide and another moves it before either receives the other's change, the system SHALL leave the guide deleted.

#### Scenario: Delete and move the same guide
- **WHEN** one user deletes a guide while another moves it, and they exchange their changes
- **THEN** neither user has the guide

### Requirement: Guides already saved keep working
The system SHALL load guides saved by earlier versions, and earlier versions SHALL be able to load the guides it saves.

#### Scenario: A room saved by an earlier version
- **WHEN** a room holds guides saved by an earlier version and a user adds another guide
- **THEN** the earlier guides and the new one are all kept

#### Scenario: Guides saved as text
- **WHEN** a room holds its guides as a JSON text and a user adds another guide
- **THEN** the guides of the text and the new one are all kept

#### Scenario: A frame without guides
- **WHEN** the last guide of a frame has been deleted
- **THEN** the guides reported to the application do not include a list for that frame

### Requirement: Deleting a frame deletes its guides
When a user deletes a frame, the system SHALL remove the guides of that frame from the room and SHALL keep the other guides.

#### Scenario: A frame is deleted while a canvas guide is added
- **WHEN** one user deletes a frame and another adds a guide to the canvas before either receives the other's change
- **THEN** the frame's guides are gone and the canvas guide is kept

### Requirement: Guides that are not persisted stay local
A guide that is not persisted SHALL stay with the user who created it when the room's guides change, until that user removes it or its frame is deleted.

#### Scenario: Another user adds a guide
- **WHEN** a user has a guide that is not persisted and another user adds a persisted guide
- **THEN** the first user has both guides and the second does not receive the one that is not persisted

#### Scenario: The frame of a local guide is deleted
- **WHEN** a user has a guide that is not persisted on a frame and the frame is deleted
- **THEN** the guide is removed

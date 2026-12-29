# Spec Delta

## Purpose

Defines what saving a node or the room metadata keeps when another user changes a different value of the same node or room at the same moment.

## ADDED Requirements

### Requirement: Saving a node keeps lists it did not change
Saving a node SHALL NOT revert a list of that node, such as its points, text blocks or erasures, that the saving user did not change.

#### Scenario: A move and a change of points
- **WHEN** one user moves a line while another changes its points, and they exchange their changes
- **THEN** both users have the line in its new position with its new points

#### Scenario: A move and a text edit
- **WHEN** one user moves a text while another saves new text for it, and they exchange their changes
- **THEN** both users have the text in its new position with its new content

#### Scenario: A move and an erasure
- **WHEN** one user moves a stroke while another erases part of it, and they exchange their changes
- **THEN** both users have the stroke in its new position with the part erased

#### Scenario: A container is moved
- **WHEN** one user moves a frame or a group while another saves a change to a list of a node inside it, and they exchange their changes
- **THEN** both users have the container in its new position and the node with its change

### Requirement: Saving metadata keeps lists it did not change
Saving the room metadata SHALL NOT revert a list in it that the saving user did not change.

#### Scenario: An application saves its own value while a guide is added
- **WHEN** an application saves a value of its own in the room metadata while another user adds a guide, and they exchange their changes
- **THEN** both users have the new value and the new guide

### Requirement: Changed lists are saved
Saving a node or the room metadata SHALL store every value that differs from the stored one, including a list in which only a nested value changed.

#### Scenario: One point of a line changes
- **WHEN** a user saves a line in which one coordinate of one point changed
- **THEN** the other users receive the new coordinate

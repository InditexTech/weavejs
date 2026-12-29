# Spec Delta

## Purpose

Defines the value saved for a custom guide when it is created or dragged, so that a guide is stored where the user placed it, on the canvas and inside frames.

## ADDED Requirements

### Requirement: The saved value is the placed position
The saved value of a guide SHALL be the position of its line, rounded to the nearest 0.5, and SHALL NOT depend on the zoom level or on the width the line is drawn with. It is measured from the canvas origin for a canvas guide and from the frame origin for a frame guide.

#### Scenario: Created while zoomed out
- **WHEN** a vertical canvas guide is created at x = 412 with the zoom at 10%
- **THEN** its saved value is 412

#### Scenario: Dragged while selected
- **WHEN** a selected guide is dragged to x = 412 at any zoom level
- **THEN** its saved value is 412

#### Scenario: Reopening does not move the guide
- **WHEN** a guide is placed and the guides are rendered again from the stored data
- **THEN** the guide is drawn at the position where it was placed

### Requirement: Frame guide values are signed
A frame guide dragged beyond the left or top edge of its frame SHALL keep a negative value and SHALL stay where it was dropped. It SHALL remain a guide of that frame.

#### Scenario: Dragged left of the frame
- **WHEN** a vertical guide of a frame whose left edge is at x = 100 is dragged to x = 70
- **THEN** its saved value is -30 and the guide is drawn at x = 70

#### Scenario: Dragged above the frame
- **WHEN** a horizontal guide of a frame whose top edge is at y = 200 is dragged to y = 150
- **THEN** its saved value is -50 and the guide is drawn at y = 150

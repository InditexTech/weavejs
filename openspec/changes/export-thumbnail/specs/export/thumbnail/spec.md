# Spec Delta

## Purpose

Lets an app get a small picture of a board without copying the whole stage or depending on what the user is looking at.

## ADDED Requirements

### Requirement: Thumbnail independent of the view
The system SHALL render the main layer content of an area, in document coordinates, the same at any zoom and position, without changing the live canvas.

#### Scenario: Zoomed and panned
- **WHEN** the thumbnail is taken at different zooms and positions
- **THEN** the pictures are the same

### Requirement: Bounded size and format
The picture SHALL fit the given limits without being upscaled, in the given format, leaving comments out unless asked for.

#### Scenario: Empty board
- **WHEN** there is nothing to draw
- **THEN** the result is null

### Requirement: Pending content has a defined result
The system SHALL wait for loading images up to a timeout, then resolve and list the nodes it could not draw.

#### Scenario: Timeout
- **WHEN** an image is still loading at the timeout
- **THEN** the picture is returned and its id is listed as incomplete

### Requirement: The page stays responsive
Rendering SHALL yield to the browser between batches and MUST NOT decode large originals when downscaled drawing is available.

#### Scenario: Large board
- **WHEN** a board with many large images is captured
- **THEN** no original is drawn

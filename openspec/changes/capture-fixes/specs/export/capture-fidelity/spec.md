# Spec Delta

## Purpose

Defines what a capture of the canvas (export or low quality clone) draws, whatever the zoom of the user and the loading state of images.

## ADDED Requirements

### Requirement: Low quality clones do not decode large originals
When downscaled drawing is available, a low quality clone of the stage MUST NOT draw the original of a large image.

#### Scenario: Many images still loading
- **WHEN** a clone is captured while many large images wait for their bitmap
- **THEN** each is drawn from its bitmap or the placeholder

### Requirement: Waiting in the queue does not give up an image
The system SHALL measure how long it waits for a bitmap from the start of the work on it.

#### Scenario: Long queue
- **WHEN** an image waits longer than the limit because others are being processed
- **THEN** it is still drawn from its bitmap once made

### Requirement: Exported content does not depend on the zoom
Exports SHALL draw frame titles, video progress bars and comment pins as at 100% zoom, and MUST leave the live canvas as it was.

#### Scenario: Zoomed out export
- **WHEN** a frame with screen sized title is exported at 10% zoom
- **THEN** the title has the same size relative to the frame as at 100%

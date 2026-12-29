# stage-rulers/overlay Specification

## Purpose
The rulers are a screen overlay: they inform the user without becoming part of the board, its exports or its interactions.

## Requirements

### Requirement: Display only
The rulers SHALL NOT receive pointer events, SHALL NOT write to the shared document and SHALL NOT be visible to peers.

#### Scenario: Click on a ruler
- **WHEN** the user clicks or drags over a ruler
- **THEN** the active tool behaves as if the ruler were not there

### Requirement: Left out of captures
The rulers SHALL NOT appear in exported images or in the minimap.

#### Scenario: Export with rulers enabled
- **WHEN** an area or nodes are exported and the area includes a ruler position
- **THEN** the image contains no ruler

#### Scenario: Minimap
- **WHEN** the minimap updates with the rulers enabled
- **THEN** the minimap shows no ruler and the rulers stay visible on the canvas

### Requirement: Above the canvas and sharp
The rulers SHALL be drawn above all other canvas layers and SHALL keep their full resolution while the stage moves.

#### Scenario: Layer added later
- **WHEN** another layer is added after the rulers are shown
- **THEN** the rulers are still drawn above it

#### Scenario: Panning with reduced resolution
- **WHEN** the stage is panned or zoomed and other layers drop their resolution
- **THEN** the rulers do not

# stage-rulers/overlay Specification

## Purpose
The rulers are a screen overlay: they inform the user without becoming part of the board, its exports or its interactions.

## Requirements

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

### Requirement: The rulers are local
The rulers SHALL NOT write to the shared document by themselves and SHALL NOT be visible to peers. Only the guides created or deleted through them are shared.

#### Scenario: Peers
- **WHEN** one user enables the rulers
- **THEN** other users see no ruler

### Requirement: Pointer ownership
With guide features available, a primary-button gesture that starts on a ruler SHALL belong to the rulers and SHALL NOT reach the active tool or change the selection. Every other gesture SHALL behave as if the rulers were not there.

#### Scenario: Gesture started on the canvas
- **WHEN** a selection marquee or a shape being drawn crosses a ruler or is released on it
- **THEN** the tool continues and finishes normally

#### Scenario: Panning from a ruler
- **WHEN** the user pans with the middle button, the space bar or the move tool starting on a ruler
- **THEN** the canvas pans

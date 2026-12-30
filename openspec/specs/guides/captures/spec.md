# guides/captures Specification

## Purpose
Guides are editing aids: they help place content and are not part of the images produced from the board.

## Requirements

### Requirement: Guides are left out of captures
Guides, snap lines and distance indicators SHALL NOT appear in exported images or in the minimap, and SHALL stay visible on the canvas after a capture.

#### Scenario: Export with visible guides
- **WHEN** an area containing visible guides is exported
- **THEN** the image contains no guide

#### Scenario: Minimap
- **WHEN** the minimap updates while guides are visible
- **THEN** the minimap shows none and the canvas still shows them

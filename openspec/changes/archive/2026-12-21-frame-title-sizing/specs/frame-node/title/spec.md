# Spec Delta

## Purpose

Defines how the title of a frame is laid out and drawn, so it is always fully visible, keeps the same distance to the frame however and whenever the frame is rendered, and can optionally keep a constant size on screen.

## ADDED Requirements

### Requirement: Title is always rendered fully on one line
The system SHALL render the frame title on a single line without truncation, also when it is wider than the frame. Newlines in the title SHALL be displayed as spaces, and the stored title SHALL NOT change.

#### Scenario: Title wider than the frame
- **WHEN** a frame has a title wider than the frame width
- **THEN** the whole title is drawn on one line and extends past the right edge of the frame

#### Scenario: Title with newlines
- **WHEN** a frame has a title containing a line break
- **THEN** the title is drawn on one line with a space in place of the break
- **AND** the stored title keeps the line break

### Requirement: Title spacing does not depend on the render zoom
With `titleSizing: 'legacy'`, the title SHALL have a constant size in canvas units and the strip that holds it SHALL use the base `titleMargin`, whatever the zoom is when the frame is rendered or updated.

#### Scenario: Created zoomed out, reloaded at 100%
- **WHEN** a frame is rendered at 25% zoom and again at 100% zoom
- **THEN** the distance between the title and the frame is the same in both renders

#### Scenario: Title updated at another zoom
- **WHEN** the title is updated at a zoom different from the one used to render the frame
- **THEN** the title keeps its position above the frame

### Requirement: Constant on-screen title size
With `titleSizing: 'screen'`, the title font size, margin and strip height SHALL be the base values divided by the current zoom, so the title has the same size on screen as at 100% zoom, at every zoom.

#### Scenario: Zoom changes
- **WHEN** the stage zoom changes from 100% to 50%
- **THEN** the title font size, margin and strip height in canvas units double, and the on-screen size does not change

#### Scenario: Title updated
- **WHEN** the title is updated at any zoom
- **THEN** it is laid out with the current zoom

#### Scenario: Default
- **WHEN** `titleSizing` is not configured
- **THEN** it is `'legacy'`

### Requirement: Title is selectable in its full width
The clickable title strip SHALL cover the full width of the title when it is wider than the frame. The selection outline, hover, snapping and drop-target detection SHALL keep using the frame body only.

#### Scenario: Click on the overflowing part of the title
- **WHEN** the user clicks on the part of the title that is past the right edge of the frame
- **THEN** the frame is selected

#### Scenario: Selection outline
- **WHEN** a frame with a title wider than the frame is selected
- **THEN** the selection outline surrounds the frame body, not the title

### Requirement: Title is not cut by the frame clip or by exports
The frame clip and the export area SHALL include the full title.

#### Scenario: Overflowing title is visible
- **WHEN** a frame with a title wider than the frame is drawn
- **THEN** the whole title is visible

#### Scenario: Export
- **WHEN** a frame with a title wider than the frame is exported
- **THEN** the exported area includes the whole title

# stage-grid Specification

## Purpose
What the stage grid plugin draws behind the board and how apps control it.

## Requirements

### Requirement: The grid is drawn whenever it is enabled
The grid SHALL cover the whole visible board from the first render, after any pan, zoom or resize, and SHALL NOT be drawn while disabled.

#### Scenario: Board opens
- **WHEN** a board with the plugin enabled finishes loading
- **THEN** the grid is visible without any interaction

#### Scenario: Board grows
- **WHEN** the board is resized to several times its width
- **THEN** the grid covers the new area

#### Scenario: Room data without a grid layer
- **WHEN** the room has no `gridLayer`
- **THEN** no grid is drawn and a warning is logged once

### Requirement: Spacing
All grid types SHALL share one spacing rule. By default the spacing on screen stays between the grid size and twice the grid size, and a level at half that spacing fades in as the user zooms. In `rulers` mode every ruler label position SHALL be on a grid line.

#### Scenario: Zoom at 150%
- **WHEN** the board is at 150% with `gridSize` 20
- **THEN** lines and dots are both 20 board units apart, with a fainter level at 10

#### Scenario: Rulers mode
- **WHEN** `spacingMode` is `rulers`
- **THEN** each labelled ruler tick has a major grid line at any zoom

### Requirement: Grid types and look
The plugin SHALL draw `lines`, `dots` or `crosses`. The origin SHALL be marked on top of the other grid items: axes for lines, a cross for dots and crosses. Line width SHALL NOT change the covered area. Light and dark themes SHALL be available and colors set by the app SHALL take precedence.

#### Scenario: Origin crossing
- **WHEN** a grid line crosses an origin axis
- **THEN** the crossing has the origin color

#### Scenario: Custom color
- **WHEN** the app sets `gridColor` and then changes the theme
- **THEN** the grid keeps the app color

### Requirement: Runtime control
Apps SHALL be able to change type, dot shape, style, theme, grid size and spacing mode, toggle the grid, and be notified with `onStageGridChange`. Changes made by exports SHALL NOT notify.

#### Scenario: Change grid size
- **WHEN** the app calls `setGridSize(8)`
- **THEN** the grid redraws with the new size and one change event is emitted

### Requirement: The grid never takes pointer input
The grid layer SHALL NOT take part in hit testing.

#### Scenario: Pointer over a grid line
- **WHEN** the pointer is over a grid line
- **THEN** no grid item is hit

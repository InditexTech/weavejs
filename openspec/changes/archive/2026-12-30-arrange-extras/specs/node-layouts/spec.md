## ADDED Requirements

### Requirement: Added images line up in columns
Images added several at a time SHALL be placed from the chosen point in a grid of the configured number of columns, each column as wide as its widest image and each row as tall as its tallest, with the configured padding between them.

#### Scenario: Mixed sizes
- **WHEN** images of different widths are added with two columns
- **THEN** the images of each column share their left side

### Requirement: Exported geometry
The system SHALL export functions that compute enclosing boxes, align, distribute and grid positions and reading order from plain boxes, without a Weave instance.

#### Scenario: Server
- **WHEN** a server calls them with boxes
- **THEN** it gets the positions the actions would use

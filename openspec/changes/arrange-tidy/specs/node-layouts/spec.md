## ADDED Requirements

### Requirement: Tidy up
With the layout `'tidy'`, the system SHALL keep the rows the nodes are in and their order, align the top of the nodes of each row and the left side of the rows, and put the same gap between neighbours and below the tallest node of each row. `columns`, `maxWidth` and `order: 'given'` SHALL move nothing. With `'parent'` it SHALL start one gap inside the corner of the frame. Tidying tidy nodes again SHALL move nothing.

#### Scenario: Ragged rows
- **WHEN** two ragged rows placed by hand are tidied
- **THEN** there are still two rows with the same nodes in the same order, aligned

#### Scenario: Pile
- **WHEN** all the nodes share some area
- **THEN** they are split in rows of the square root of their number

#### Scenario: Twice
- **WHEN** tidy up is run twice
- **THEN** the second one moves nothing

## MODIFIED Requirements

### Requirement: Gap
An explicit `gap` SHALL apply between columns, neighbours and rows. Without it a grid SHALL use 20, and tidy up SHALL use the most common non-negative gap between neighbours of a row and between rows, the middle one among equally common ones, or 20 when there is none. A gap that is negative or not a finite number SHALL move nothing, with the reason `invalid-gap`.

#### Scenario: No gap
- **WHEN** a gap of 0 is given
- **THEN** neighbouring nodes of a grid touch

#### Scenario: Most common gap
- **WHEN** nodes with gaps of 30, 30 and 40 are tidied
- **THEN** every gap is 30

## ADDED Requirements

### Requirement: Masonry
With the layout `'masonry'`, the system SHALL give the nodes one width, `columnWidth` or their median width, keeping their proportions, and put each one in the shortest of the columns, filled in reading order. Arranging again SHALL move nothing.

#### Scenario: Shortest column
- **WHEN** nodes of different heights are arranged in two columns
- **THEN** each one goes below the column that is shortest

### Requirement: Justified rows
With the layout `'justified'`, the system SHALL place the nodes in rows of one height each that fill `maxWidth`, by default the width of the box around them, near `rowHeight`, by default their median height, keeping proportions and without stretching the last row. Arranging again SHALL move nothing.

#### Scenario: Filled row
- **WHEN** nodes are arranged in justified rows
- **THEN** every row but the last has the given width

### Requirement: Layouts that resize
Masonry and justified rows SHALL resize only nodes match size can resize, except frames; others SHALL be reported as skipped with `not-resizable`. With `'parent'` they SHALL fit the width of the frame, one gap in.

#### Scenario: Frame selected
- **WHEN** a frame and two images are arranged in masonry
- **THEN** the images are arranged and the frame is reported as skipped

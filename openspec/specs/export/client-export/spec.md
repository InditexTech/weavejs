# export/client-export Specification

## Purpose
Defines how a client-side export of nodes or of an area of the canvas settles, and what an area export contains.

## Requirements

### Requirement: Every export settles
A client-side export of nodes or of an area SHALL resolve with its result, in each of the image, blob, canvas and data URL return formats.

#### Scenario: Area as a canvas
- **WHEN** an area is exported with the canvas return format
- **THEN** the promise resolves with a canvas

#### Scenario: Nodes as a canvas
- **WHEN** nodes are exported with the canvas return format
- **THEN** the promise resolves with a canvas

#### Scenario: Other return formats
- **WHEN** nodes or an area are exported as an image, a blob or a data URL
- **THEN** the promise resolves with a result of that kind

### Requirement: A failed export rejects
A client-side export that cannot produce its result MUST reject with an error.

#### Scenario: The browser refuses to read the canvas
- **WHEN** the canvas cannot be read, for example because it holds an image from another origin without permission
- **THEN** an export as an image, a blob or a data URL rejects

#### Scenario: No result is produced
- **WHEN** the browser produces no blob, or the produced image cannot be loaded
- **THEN** the export rejects

### Requirement: Exports leave nothing behind
An export MUST release the temporary resources it creates, whether it succeeds or fails, and MUST leave the live canvas as it was.

#### Scenario: Successful export
- **WHEN** an export resolves
- **THEN** no temporary stage remains

#### Scenario: Failed export
- **WHEN** an export rejects
- **THEN** no temporary stage remains

### Requirement: An area export shows the content of the area
An area export SHALL draw the nodes in the area over the background color, which SHALL fill the parts of the area with no content.

#### Scenario: Area with nodes
- **WHEN** an area that contains a node is exported
- **THEN** the node is visible in the result

#### Scenario: Empty part of the area
- **WHEN** an exported area has a part with no nodes
- **THEN** that part has the background color

### Requirement: An area export follows what is on screen
The area of an area export is given in pixels of the stage container. The result SHALL hold what is shown in that rectangle at any zoom and pan.

#### Scenario: Zoomed and panned board
- **WHEN** an area is exported from a board that is zoomed and panned
- **THEN** the result shows the nodes seen in that rectangle, and the background color everywhere else in it

### Requirement: Export tools end when an export fails
An export tool MUST leave export mode when its export fails, and MUST pass the error to its caller.

#### Scenario: Failed export from a tool
- **WHEN** an export started by the export nodes or export stage tool fails
- **THEN** the tool is no longer active and its trigger rejects with the error

# Spec Delta

## Purpose

Defines what happens when a frame is created, either by the frame tool or by building its state programmatically, so apps can rely on the new frame being selected, identifiable and carrying the title and background it was given.

## ADDED Requirements

### Requirement: Frame tool selects the created frame
After the frame tool creates a frame, the system SHALL leave that frame as the only selected node and return to the selection tool.

#### Scenario: Click on the canvas
- **WHEN** the frame tool is triggered and the user clicks on the canvas
- **THEN** a frame is created at the click point and it is the selected node

#### Scenario: Frame not rendered yet
- **WHEN** the frame tool finishes and the frame has not been rendered yet, because adding a node only writes the state
- **THEN** the frame is selected as soon as it is rendered, and no other node is selected in between

#### Scenario: Tool cancelled before placing a frame
- **WHEN** the frame tool is cancelled before a frame is placed
- **THEN** no node is selected and nothing waits for a frame to render

#### Scenario: Previous selection cleared
- **WHEN** other nodes were selected before the frame tool was triggered
- **THEN** after creation only the new frame is selected

### Requirement: Frame creation reports the created frame
The `onAddedFrame` event SHALL carry the id of the created frame as `nodeId`, so an app can identify it, for example to focus a title field.

#### Scenario: Event payload
- **WHEN** the frame tool creates a frame
- **THEN** `onAddedFrame` is emitted with `{ nodeId }` equal to the id of the new frame

### Requirement: Frame state built programmatically keeps title and background
Building a frame state from attributes (for example from the backend MCP `add-node` tool) SHALL keep `title` and `frameBackground` as the frame's own `title` and `frameBackground` props and SHALL NOT write them into any other prop.

#### Scenario: Title and background given
- **WHEN** a frame state is built with `title: 'Moodboard'` and `frameBackground: '#F0F0F0'`
- **THEN** the frame state has `title: 'Moodboard'` and `frameBackground: '#F0F0F0'`
- **AND** its `stroke` is not changed by them

#### Scenario: Title and background omitted
- **WHEN** a frame state is built without `title` and `frameBackground`
- **THEN** the default title and background are kept

### Requirement: Frame state updates do not alter stroke
Updating a frame state SHALL NOT write the border settings (`borderColor`, `borderWidth`) into the frame's `stroke` or `strokeWidth` props. The frame border keeps coming from the frame node configuration.

#### Scenario: Update with border attributes
- **WHEN** a frame state is updated with `borderColor` or `borderWidth`
- **THEN** the frame's `stroke` and `strokeWidth` props are unchanged

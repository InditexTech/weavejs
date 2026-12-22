# Spec Delta

## Purpose

Defines where pasted nodes land when an app pastes at an explicit point, and when a paste moves the camera, so an app does not have to move nodes or restore the view after the SDK has already changed them.

## ADDED Requirements

### Requirement: A paste at a point lands on the point
When `paste(position, relativePosition)` is called, the system SHALL place the top-left of the pasted nodes on the given point, on the main layer and inside frames, and SHALL NOT apply `paddingOnPaste` to that paste.

#### Scenario: Paste on the main layer with padding enabled
- **WHEN** `paddingOnPaste` is enabled with `paddingX: 20` and `paddingY: 20`, the stage is zoomed to 30%, and a rectangle is pasted at a point over the main layer
- **THEN** the pasted rectangle's top-left is at that point

#### Scenario: Repeated paste at the same point
- **WHEN** the same point is pasted at twice in a row
- **THEN** both pastes land at that point, with no growing offset

#### Scenario: Paste inside a frame
- **WHEN** a paste at a point is made over a frame
- **THEN** the nodes are placed at that point inside the frame, as before

### Requirement: Padding is kept for pastes without a target
A paste without an explicit point SHALL keep applying and growing `paddingOnPaste`. A paste at a point SHALL NOT change the accumulated padding.

#### Scenario: Plain paste after a paste at a point
- **WHEN** a paste at a point is followed by a plain paste of the same clipboard content
- **THEN** the plain paste is offset by one padding step, as if the paste at a point had not happened

### Requirement: A paste at a point does not move the camera when the nodes are visible
After a paste at a point, the fit step SHALL leave the camera untouched when the box of the pasted nodes, plus the fit padding, is already inside the viewport.

#### Scenario: Nodes already visible
- **WHEN** nodes are pasted at a point and their box is already inside the viewport
- **THEN** the stage position and scale do not change

#### Scenario: Nodes outside the viewport
- **WHEN** nodes are pasted at a point and their box fits in the view but is not inside the current viewport
- **THEN** the view is recentred on the nodes keeping the current scale

#### Scenario: Nodes larger than the view
- **WHEN** nodes are pasted at a point and their box does not fit in the view
- **THEN** the view zooms to fit them, as before

### Requirement: A plain paste keeps recentring on the pasted nodes
A paste without an explicit point SHALL keep fitting the camera to the pasted nodes as before, recentring on them even when they are already visible.

#### Scenario: Plain paste of visible nodes
- **WHEN** nodes are pasted without a point and their box is already inside the viewport
- **THEN** the view is recentred on the pasted nodes, keeping the current scale

### Requirement: The fit can be limited to when it is needed
The stage zoom fit operations and the fit-to-selection tool SHALL accept an `onlyIfNeeded` option, default `false`. With `smartZoom` and `onlyIfNeeded`, a box already inside the viewport, plus the fit padding, SHALL leave the camera untouched. Without `onlyIfNeeded` the behaviour SHALL be unchanged.

#### Scenario: Default
- **WHEN** a fit is made with `smartZoom` and without `onlyIfNeeded` over a box that is already visible
- **THEN** the view is recentred on the box, as before

#### Scenario: Only if needed
- **WHEN** a fit is made with `smartZoom` and `onlyIfNeeded` over a box that is already visible
- **THEN** the stage position and scale do not change

### Requirement: Fitting the camera after a paste is optional
The plugin SHALL support a `fitOnPaste` config option, default `true`, and `paste` SHALL accept a third argument `{ fit?: boolean }`. When both are set, the call option SHALL win.

#### Scenario: Disabled by config
- **WHEN** `fitOnPaste` is `false` and a paste is made without call options
- **THEN** the camera is not fitted, the nodes are selected and `onPaste` is emitted

#### Scenario: Disabled for one call
- **WHEN** `fitOnPaste` is `true` and `paste(position, relativePosition, { fit: false })` is called
- **THEN** the camera is not fitted for that paste

#### Scenario: Enabled for one call
- **WHEN** `fitOnPaste` is `false` and a paste is made with `{ fit: true }`
- **THEN** the camera is fitted for that paste

#### Scenario: Default behaviour
- **WHEN** neither the config nor the call sets the option
- **THEN** the paste fits the camera

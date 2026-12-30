# stage-minimap/navigation Specification

## Purpose
Lets users move the view of the board directly from the minimap, by clicking on it or dragging the outline.

## Requirements

### Requirement: Click to jump
A press and release on the map without moving SHALL center the view on that board point, inside or outside the outline, keeping the zoom.

#### Scenario: Click outside the outline
- **WHEN** the user clicks a point of the map outside the outline
- **THEN** the view is centered on that point

#### Scenario: Click inside an outline that fills the map
- **WHEN** the board is zoomed far out and the user clicks on the content inside the outline
- **THEN** the view is centered on that point

### Requirement: Drag to move the view
Dragging on the map SHALL move the view with the pointer. A drag that starts inside the outline SHALL keep the grabbed offset; one that starts outside SHALL center the view there first.

#### Scenario: Drag the outline
- **WHEN** the user drags from inside the outline
- **THEN** the view moves by the same distance, without jumping

#### Scenario: Pointer leaves the map
- **WHEN** the pointer moves outside the map while dragging
- **THEN** the view keeps following until the pointer is released

#### Scenario: Touch
- **WHEN** the user drags on the map with a finger
- **THEN** the view moves and the page does not scroll

### Requirement: Stable scale while pressed
The map MUST keep its scale and position from pointer down to pointer up, and SHALL fit the content and the view again on release.

#### Scenario: Drag beyond the content
- **WHEN** the user holds the pointer still after dragging past the content
- **THEN** the view stays still

### Requirement: Accuracy at any shape
Click and drag SHALL reach the board point under the pointer whatever the shapes of the stage and the map, also when the map element is scaled with CSS, evenly or not.

#### Scenario: Tall stage, wide map
- **WHEN** the stage is taller than wide, the map is 16:9 and the element is scaled with CSS
- **THEN** a click centers the view on the clicked point

#### Scenario: Size changed while pressed
- **WHEN** the map changes size while a pointer is pressed on it
- **THEN** the press ends and the view stays where it is

### Requirement: Navigation behaves as panning
Moving the view from the map SHALL update what follows panning, such as the grid and custom guides, and navigation MUST be unavailable while the plugin is disabled.

#### Scenario: Grid follows
- **WHEN** the user moves the view from the map with the grid visible
- **THEN** the grid covers the new view

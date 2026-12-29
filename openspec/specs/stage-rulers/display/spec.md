# stage-rulers/display Specification

## Purpose
Rulers along the top and left edges of the canvas let users read positions, the extent of the selection and the pointer position at any pan and zoom.

## Requirements

### Requirement: Rulers are opt-in
The rulers SHALL be disabled unless the host sets `config.enabled` to `true` or enables the plugin. While disabled they SHALL NOT add anything to the canvas.

#### Scenario: Registered with defaults
- **WHEN** the plugin is registered without configuration
- **THEN** no ruler is shown and no canvas layer is added

#### Scenario: Enable and disable at runtime
- **WHEN** the host enables the plugin and later disables it
- **THEN** the rulers appear, then they and their canvas layer are removed

### Requirement: Scale follows the view
The rulers SHALL have a constant size on screen, a corner square, and ticks and labels in canvas (world) coordinates with the origin at 0. They SHALL update with every pan, zoom and resize.

#### Scenario: Pan and zoom
- **WHEN** the stage is panned or zoomed
- **THEN** each label stays aligned with the canvas coordinate it names

#### Scenario: Readable labels at any zoom
- **WHEN** the zoom changes
- **THEN** the distance between labelled ticks is 1, 2 or 5 times a power of ten and at least the configured minimum spacing on screen

#### Scenario: Custom label format
- **WHEN** the host sets `formatLabel`
- **THEN** every ruler value, including the selection and pointer values, is the text it returns for that value and axis

### Requirement: Selection extent
When nodes are selected, each ruler SHALL show a band covering the extent of the whole selection on its axis, with the value of both edges.

#### Scenario: Selection and live changes
- **WHEN** the selection is dragged, resized, rotated, or changed by a peer
- **THEN** the band and its values follow it

#### Scenario: No selection
- **WHEN** nothing is selected or no selection plugin is registered
- **THEN** no band is shown

### Requirement: Pointer value
While the pointer is over the canvas, each ruler SHALL show the canvas coordinate under it.

#### Scenario: Pointer moves and leaves
- **WHEN** the pointer moves over the canvas and then leaves it
- **THEN** both values follow it and then disappear

### Requirement: Styling
The host SHALL be able to style strips, corner, ticks, labels, selection band and pointer value, and set the top and left inset, at construction and through `setStyle`. `setStyle` SHALL merge a partial style and `getStyle` SHALL return the configured style.

#### Scenario: Runtime theme change
- **WHEN** `setStyle` is called with some values
- **THEN** those change immediately and the others stay

#### Scenario: Invalid colour
- **WHEN** a colour is not a valid canvas colour, such as `var(--x)`
- **THEN** the default colour is used

#### Scenario: Style set while disabled
- **WHEN** `setStyle` is called before the rulers are enabled
- **THEN** the style applies when they appear

#### Scenario: Upscale mode
- **WHEN** the stage is upscaled with CSS
- **THEN** ruler thickness, ticks, text and inset keep their configured size on screen

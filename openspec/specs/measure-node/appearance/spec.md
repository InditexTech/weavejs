# measure-node/appearance Specification

## Purpose
Defines the default look of a measure and what an application can change of it.

## Requirements

### Requirement: A measure is readable by default
By default a measure SHALL have a solid measure line, a tick at each end, dashed extension lines, which start 8 canvas px from the measured points and run 8 canvas px past the measure line, and its distance in a filled box of the line color.

#### Scenario: Default look
- **WHEN** a measure is drawn with no style configured
- **THEN** its text is inside a filled box and its ends are ticks

### Requirement: The look is configurable
The application SHALL be able to set the end shape (tick, arrow or dot), to disable or restyle the box, to place the text beside an unbroken line and to leave a gap before the extension lines. Colors already set on the measure line and end circles SHALL apply to the box and the ends when these have no color of their own.

#### Scenario: Overridden line color
- **WHEN** only the measure line color is configured
- **THEN** the box takes that color

### Requirement: A selected measure stands out
A selected measure SHALL take the selection color, blue by default and configurable, and show a handle on each measured point and a separation grip on the measure line, or beyond it when the line has no room. Captures SHALL show it as not selected.

#### Scenario: Selection
- **WHEN** a measure is selected
- **THEN** it takes the selection color, and takes its own colors back when deselected

#### Scenario: Export while selected
- **WHEN** a selected measure is captured
- **THEN** the capture has no handles and no selection color

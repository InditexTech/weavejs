## Purpose

Defines how a stroke node turns its recorded points and an optional per-stroke look into a ribbon, so that turns, ends and translucent colours render cleanly and identically for every viewer while strokes without a look render exactly as before.

## Requirements

### Requirement: Strokes without a look render as before
The system SHALL render a stroke that has no look setting exactly as in the previous release, except that its line reaches its last point, and SHALL NOT require any change to existing documents.

#### Scenario: Existing stroke
- **WHEN** a document created before this change is opened
- **THEN** every stroke is drawn the same as in the previous release, except that a stroke whose last points are closer together than the minimum spacing of its line ends at its last point

### Requirement: A stroke's look is stored with the stroke
The system SHALL allow a stroke to carry an optional look describing its outline mode, curve type, width rule, end treatment and zoom handling. The look SHALL be part of the stroke's saved data, so every viewer and every export draws it the same way. A viewer that does not understand a look SHALL draw the stroke as a legacy stroke.

#### Scenario: Two viewers
- **WHEN** a stroke with a look is shown to two users on different devices
- **THEN** both see the same outline

#### Scenario: Look not understood
- **WHEN** a viewer runs an earlier release that does not know the look
- **THEN** the stroke is drawn with the legacy rendering and no error occurs

### Requirement: Round outline keeps turns and ends round
When a stroke's outline mode is round, the system SHALL draw it as the union of discs at the recorded points joined by segments, filled once, so that sharp turns, reversals and ends are round and never produce spikes, notches or flattened tips, for any stroke width.

#### Scenario: A reversal like the top of an "n"
- **WHEN** a stroke goes up and immediately back down along nearly the same path
- **THEN** the outline at the turning point is round and has no spike

#### Scenario: A sharp point like the bottom of a "v"
- **WHEN** a stroke turns sharply
- **THEN** the outline at the point is round, with a width equal to the stroke width at that point

#### Scenario: Pressure changes
- **WHEN** pressure differs between neighbouring points
- **THEN** the outline width changes smoothly between them without exceeding the wider of the two

### Requirement: Translucent colours are uniform
The system SHALL draw a stroke in a translucent colour with the same opacity everywhere, including its ends and the places where the stroke crosses itself or where dash segments meet.

#### Scenario: A translucent stroke with round ends
- **WHEN** a stroke with a colour of 50% opacity is drawn
- **THEN** every point of the ribbon, including both ends, has the same opacity

#### Scenario: A dashed translucent stroke
- **WHEN** a dashed stroke has a translucent colour
- **THEN** each dash has uniform opacity

### Requirement: The curve through points does not overshoot
When a stroke's curve type is centripetal, the system SHALL draw a curve through the recorded points that stays within a bounded distance of the polyline joining them, for unevenly spaced points, for both position and width.

#### Scenario: Close points followed by a far point
- **WHEN** two recorded points are very close and the next is much farther away
- **THEN** the curve does not bulge outside a small envelope around the polyline

#### Scenario: Uneven pressure spacing
- **WHEN** pressure changes between unevenly spaced points
- **THEN** the drawn width never exceeds the widest of the neighbouring widths

### Requirement: Rendering detail can follow the zoom level
When zoom-aware detail is on, the system SHALL choose point spacing and curve subdivision in screen pixels, so the visible smoothness of a stroke does not depend on the zoom level.

#### Scenario: Zoomed in
- **WHEN** a stroke is shown at 200% zoom with zoom-aware detail on
- **THEN** no straight facets longer than one screen pixel are visible along its curves

### Requirement: Width follows a configurable rule
The system SHALL compute a stroke's width from pressure using a rule stored in the look: a minimum and maximum width as fractions of the stroke width, a response curve, and optional start and end tapers. The legacy rule SHALL remain the one used when no look is present. When a stroke is shorter than its start and end tapers together, the system SHALL shorten both in proportion, so that the stroke reaches its full width where they meet and is not narrowed from both ends at once.

#### Scenario: Constant pressure
- **WHEN** a stroke has the same pressure at every point and the look defines a width range
- **THEN** its width is constant and lies within the range

#### Scenario: Tapered ends
- **WHEN** the look defines start and end tapers
- **THEN** the stroke narrows toward both ends over the configured distances

#### Scenario: A stroke shorter than its tapers
- **WHEN** a stroke is shorter than its start and end tapers together
- **THEN** both tapers are shortened in proportion and the stroke reaches its full width where they meet

#### Scenario: A stroke long enough for its tapers
- **WHEN** a stroke is at least as long as its start and end tapers together
- **THEN** it is drawn over the configured distances, as before

### Requirement: Looks can be previewed on existing strokes without saving
The system SHALL support a viewer-side override that draws all strokes with a chosen look on that screen only. The override SHALL NOT change any saved stroke and SHALL NOT be seen by other users.

#### Scenario: Preview
- **WHEN** a preview look is turned on
- **THEN** all strokes on that screen are drawn with it and no document change is made

#### Scenario: Preview off
- **WHEN** the preview is turned off
- **THEN** every stroke is drawn with its own saved look, or as legacy if it has none

### Requirement: Public rendered geometry
The stroke node SHALL expose, for a stroke, the centerline and the half-width at each of its points as the renderer uses them, for strokes with a look and strokes without one, at the current zoom. The result SHALL be the one that is drawn, so that other features can work on the drawn shape. It SHALL also give the geometry the stroke would have with other points or with another look, so that a change to a stroke can be measured before it is made.

#### Scenario: Look stroke
- **WHEN** the geometry of a stroke with a look is requested
- **THEN** it equals the centerline and widths used to draw it

#### Scenario: Legacy stroke
- **WHEN** the geometry of a stroke with no look is requested
- **THEN** it equals the centerline and widths of the legacy ribbon

#### Scenario: Other points or another look
- **WHEN** the geometry is requested for other points, or for another look
- **THEN** it is the geometry the stroke would be drawn with them

### Requirement: Saved erasures are clipped out of the stroke
When a stroke has `erasures`, the renderer SHALL draw the stroke as it always draws it, with the area of each erasure clipped out, in every draw path: the legacy ribbon with and without a look, and the round outline. The holes SHALL be applied however they overlap. A stroke with no erasure, or none that reaches its ink, SHALL be drawn exactly as before. Entries of `erasures` that are not well formed SHALL be left out, and the stroke SHALL be drawn with the rest.

#### Scenario: Erased middle
- **WHEN** an erasure covers the middle of a stroke
- **THEN** the covered part is not drawn and the rest is drawn as it was, to the edge of the erasure

#### Scenario: Overlapping erasures
- **WHEN** two erasures overlap
- **THEN** the union of both is clear, and nothing in the overlap shows

#### Scenario: Nothing reached
- **WHEN** the erasures of a stroke do not reach it
- **THEN** it is drawn exactly as without them

#### Scenario: Malformed entry
- **WHEN** an entry of `erasures` has no points, a radius that is not positive, or numbers that are not finite
- **THEN** that entry is ignored and the stroke draws

#### Scenario: Translucent colour
- **WHEN** a translucent stroke is drawn with erasures
- **THEN** every pixel outside the erased area has the alpha it has without them

### Requirement: Non-serialized erase mask
The stroke node SHALL support a local erase mask: a list of erasures in the node's own coordinates, applied with the saved ones, while a drag with the eraser goes on. The mask SHALL NOT be written to the document, SHALL NOT be sent to other users and SHALL NOT appear in the serialized node. Setting the mask to nothing SHALL draw the stroke as it is saved.

#### Scenario: Mask on
- **WHEN** a mask covers the middle of a stroke
- **THEN** the covered part is not drawn and the rest is drawn as before

#### Scenario: Serialize
- **WHEN** a node with a mask is serialized
- **THEN** the result has no mask, and has the saved erasures

#### Scenario: Mask removed
- **WHEN** the mask is cleared
- **THEN** the stroke is drawn as it is saved

### Requirement: The box and the pick area follow what is left
When a stroke has saved erasures or is a piece of a split stroke, its box in its own space SHALL enclose the clipped ink, without extra padding from its nominal stroke width. Its pick area SHALL follow the clipped outline, not the box around it. A stroke with nothing left to see SHALL keep its original box. The local erase mask SHALL NOT change either.

#### Scenario: End erased
- **WHEN** the end of a stroke is erased
- **THEN** its frame ends where the ink does, and a click on the erased end does not pick it

#### Scenario: Middle erased
- **WHEN** only the middle of a stroke is erased
- **THEN** its frame still encloses both ends and a click on the erased ink does not pick it

#### Scenario: Thin ink after a cut
- **WHEN** a pressure-sensitive stroke is split and its visible ink is narrower than its configured stroke width
- **THEN** each piece has a frame around its own ink and cannot be picked through the gap or unused width

#### Scenario: Erasures change
- **WHEN** an erasure is added, the outline changes, or the zoom changes
- **THEN** the box is worked out again, and otherwise it is kept

### Requirement: A resize moves the erasures with the stroke
When the stroke bakes a resize into its points, it SHALL scale its erasures by the same factors: the paths and the axes along each axis, and the radius of a circle by the mean of the two.

#### Scenario: Uniform resize
- **WHEN** an erased stroke is resized to one and a half times its size
- **THEN** every path is one and a half times as far from the origin and every radius one and a half times as large

#### Scenario: Stretched
- **WHEN** an erased stroke is stretched along one axis
- **THEN** the paths and the axes of squares follow each axis, and a circle takes the mean of the two scales

### Requirement: A visible range draws one stretch of the line
A stroke with a `visibleRange` SHALL draw only the stretch of its rendered line between its cuts: the cut at the start, if it has one, and the cut at the end, if it has one; a missing cut is the end of the stroke. The stretch SHALL be drawn with the look, width, taper, variance, dash and colour of the whole stroke, to the edge of each cut and of the erasures, and the pieces of a stroke SHALL draw together what the stroke draws. A range that does not fit the line of the stroke SHALL be ignored, and the whole stroke drawn. The box and the pick area of the stroke SHALL be those of its stretch.

#### Scenario: Left piece
- **WHEN** a stroke has only an end cut
- **THEN** it draws the line from its start to the cut, and nothing beyond

#### Scenario: Right piece
- **WHEN** a stroke has only a start cut
- **THEN** it draws the line from the cut to its end

#### Scenario: Pieces together
- **WHEN** the pieces of a stroke are drawn together
- **THEN** every pixel that the stroke draws is drawn by one of them, and no pixel is drawn by two of them except at antialiased edges

#### Scenario: A range that does not fit
- **WHEN** a stroke has a visible range whose cuts are not on its line
- **THEN** the whole stroke is drawn

### Requirement: A resize moves the cuts with the stroke
When a resize bakes its scale into the points of a stroke, its cuts SHALL be scaled with them, by the same factors along each axis. The position of a cut along the line SHALL NOT change under a uniform scale.

#### Scenario: Uniform resize of a piece
- **WHEN** a piece is resized to twice its size
- **THEN** its cut points are twice as far from the origin and the piece draws the same stretch of the line

### Requirement: Flat or round ends
A look MAY set `ends` to `flat`. A round-outline stroke with flat ends SHALL NOT draw discs at its start and end, and a stroke of a single point SHALL still be drawn as a disc. The default SHALL be round ends.

#### Scenario: Flat ends
- **WHEN** a stroke with `ends` set to `flat` is drawn
- **THEN** its start and end are cut square

#### Scenario: Single point
- **WHEN** a flat-ended stroke has one point
- **THEN** it is drawn as a disc

### Requirement: Deterministic width variance
A look MAY set `variance` from 0 to 1. The variation SHALL depend only on the stroke id and the points, so every viewer and every redraw yields the same outline. A variance of 0 SHALL add no variation.

#### Scenario: Two viewers
- **WHEN** a stroke with variance is shown on two devices
- **THEN** both draw identical widths

#### Scenario: Redraw
- **WHEN** a stroke is redrawn at a different zoom
- **THEN** its relative width profile is the same

### Requirement: Width easing and nib
A look MAY set `width.easing` to reshape the width response, and `width.nibAngle` and `width.nibContrast` so that width follows the angle between the direction of travel and the nib, measured over a distance window. Both SHALL apply to the legacy ribbon and the round outline. With the defaults, widths SHALL equal those of the previous release.

#### Scenario: Nib across and along
- **WHEN** a nib stroke travels perpendicular to the nib and then parallel to it
- **THEN** the perpendicular part is wider by the nib contrast

#### Scenario: Defaults
- **WHEN** a look sets none of these fields
- **THEN** widths equal those of the previous release

### Requirement: New fields degrade gracefully
New look fields SHALL be optional with `look.version` remaining 1. A stored value that is invalid SHALL be clamped or replaced by its default, so it can never make the renderer misbehave.

#### Scenario: Invalid stored value
- **WHEN** a stored look has `variance` of 5
- **THEN** it is clamped to the maximum and the stroke is drawn

### Requirement: The line of a stroke reaches its last point
The system SHALL draw the line of a stroke, with a look or without one, up to its last point, whatever the spacing of the points. The same shape drawn from dense points and from sparse points SHALL end in the same place, so that the end of a stroke, and a taper measured from it, do not move when its points are reduced.

#### Scenario: Dense points
- **WHEN** a stroke has points closer together than the minimum spacing of its line
- **THEN** the line ends at the last point

#### Scenario: Dense and sparse
- **WHEN** one shape is drawn from dense points and from a few points
- **THEN** both lines end at the same position

### Requirement: The box of a stroke includes its ink
The system SHALL give as the box of a stroke the box of its points widened by half of its stroke width on every side, for every caller of its client rectangle, including one that leaves the stroke of a node out of its box, since the stroke of this node is its ink and not a border. The width and the height of the node SHALL remain those of the box of its points. The frame of a hover and the frame of a selection SHALL be the same box.

#### Scenario: A caller that leaves the stroke out
- **WHEN** a stroke with a stroke width of 24 is asked for its box and the caller leaves the stroke out
- **THEN** the box is the box of its points widened by 12 on every side

#### Scenario: Hover and selection
- **WHEN** a stroke is hovered and, then, selected
- **THEN** the frame of the hover and the frame of the selection have the same position and size, and surround the line, its ends included

#### Scenario: The saved node
- **WHEN** a stroke is saved
- **THEN** its width and height are those of the box of its points, as before

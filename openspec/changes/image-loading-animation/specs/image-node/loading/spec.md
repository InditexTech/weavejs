# Spec Delta

## Purpose

Defines what an image node shows on screen while its image loads, when it becomes ready and when it cannot be loaded.

## ADDED Requirements

### Requirement: Loading effects are opt-in
The system SHALL show loading effects only when the image node is configured with `style.loading.enabled` set to `true`. Otherwise drawing, events and saved state MUST be unchanged.

#### Scenario: Default configuration
- **WHEN** an image node is registered without `style.loading` and an image loads or fails
- **THEN** the flat placeholder and the immediate swap are shown as before

### Requirement: Skeleton while loading
When enabled, an image with nothing to show yet SHALL be drawn as a skeleton with a picture glyph and a moving light sweep, within the bounds of the node.

#### Scenario: Loading from a URL
- **WHEN** an image with no thumbnail is downloading
- **THEN** the skeleton with its sweep is shown

#### Scenario: Retrying
- **WHEN** a load attempt fails and another attempt will follow
- **THEN** the image is still shown as loading

#### Scenario: Waiting for an upload
- **WHEN** an image node has no URL yet and no thumbnail
- **THEN** it is shown as loading and not as failed

### Requirement: Loading cursor matches what is shown
When enabled, hovering an image drawn as loading SHALL show the configured loading cursor, including while it waits for an upload URL. A failed image SHALL show the normal cursor.

#### Scenario: Waiting for an upload
- **WHEN** the pointer enters an image node with no URL yet and no thumbnail
- **THEN** the loading cursor is shown

#### Scenario: Failed image
- **WHEN** the pointer enters a failed image
- **THEN** the normal cursor is shown

### Requirement: A finished load does not take over the cursor
With or without loading effects, an image that finishes loading or fails SHALL change the cursor only when the pointer is over it and the loading cursor is showing.

#### Scenario: Another tool is active
- **WHEN** an image finishes loading while a tool shows its own cursor
- **THEN** the cursor does not change

#### Scenario: Pointer resting on the image
- **WHEN** an image finishes loading under a resting pointer that shows the loading cursor
- **THEN** the normal cursor of the image is shown

### Requirement: Spinner over the thumbnail
When enabled, while a thumbnail is shown and the final image is pending, the system SHALL draw a small spinner indicator over the thumbnail, with no text.

#### Scenario: Upload with thumbnail
- **WHEN** an uploaded image shows its thumbnail and the final image is not ready
- **THEN** the thumbnail and the spinner are shown

### Requirement: Fade-in when ready
When enabled, an image that was shown as loading SHALL fade in over 350 ms from the skeleton or thumbnail. Readiness events and load completion MUST NOT be delayed by the fade.

#### Scenario: Image becomes ready
- **WHEN** a loading image becomes ready
- **THEN** it fades in, and the readiness event is emitted at the same moment as without effects

#### Scenario: Already loaded image
- **WHEN** an already loaded image is drawn again, for example after grouping
- **THEN** it does not fade

### Requirement: Failed images are recognisable
When enabled, an image that has a URL, has exhausted its load attempts and has nothing else to show SHALL be drawn as a broken-picture card with no text.

#### Scenario: All attempts fail
- **WHEN** every load attempt of an image with no thumbnail fails
- **THEN** the broken-picture card is shown

#### Scenario: Later success
- **WHEN** a failed image gets a new URL that loads
- **THEN** the image replaces the card

### Requirement: Replacing the URL keeps the previous image
Changing the URL of a loaded image SHALL keep the previous image visible, with no skeleton, spinner, fade or error card.

#### Scenario: Replacement pending or failed
- **WHEN** the URL of a loaded image changes and the new one is pending or fails
- **THEN** the previous image stays as it is

### Requirement: Effects are local and visual only
Effects MUST NOT be saved to the shared state and MUST NOT appear in client or server exports, clones, or the minimap.

#### Scenario: Export while loading
- **WHEN** content with a loading image is exported
- **THEN** the export shows what it would show with effects disabled

#### Scenario: Node caching enabled
- **WHEN** image caching is enabled and an image is loading
- **THEN** the effects still animate, and the image is cached once it has settled

### Requirement: Animation respects motion and performance
Animation SHALL run only while at least one image in view is loading or fading. It MUST leave most of the time free: the more a redraw costs, the fewer frames it draws, and a board too costly to redraw shows still effects and no fade. It SHALL be still while the stage is panning or zooming or the user is scrolling or dragging, and a sweep or spinner SHALL stop moving after 60 seconds. When the user prefers reduced motion there SHALL be no sweep, spin or fade.

#### Scenario: Costly board
- **WHEN** redrawing the board takes longer than a frame
- **THEN** the effects are still and ready images swap at once

#### Scenario: Scrolling while images load
- **WHEN** the user scrolls or drags on the board
- **THEN** the effects draw no frames until the input ends

#### Scenario: Small images
- **WHEN** an image is shown small on screen
- **THEN** its icon is smaller, and omitted only when the image is very small

#### Scenario: Nothing loading in view
- **WHEN** no image in view is loading or fading
- **THEN** no animation frames are produced by the effects

#### Scenario: Reduced motion
- **WHEN** the user prefers reduced motion
- **THEN** a static skeleton, spinner or card is shown and the image swaps at once

### Requirement: Each state can be drawn by the application
The system SHALL let a consumer supply its own drawing for the loading, thumbnail pending and failed states, each on its own. A state with no supplied drawing MUST use the built-in one, and the built-in drawings MUST be reusable by the consumer. The system keeps deciding when each is drawn.

#### Scenario: One state replaced
- **WHEN** a consumer supplies a drawing for the failed state only
- **THEN** that state uses it and the other states use the built-in drawings

#### Scenario: Flipped image
- **WHEN** a supplied drawing is used on a flipped image
- **THEN** it is not mirrored

#### Scenario: Supplied drawing fails
- **WHEN** a supplied drawing throws
- **THEN** the built-in drawing is shown and the problem is reported once

### Requirement: Effect colours and fade are configurable
The system SHALL let the colours of the skeleton, sweep, glyph and error card be configured, with defaults for each.

#### Scenario: Custom fade duration
- **WHEN** a consumer sets the fade duration to 0
- **THEN** a ready image is shown at once

#### Scenario: Custom colours
- **WHEN** a consumer sets one of the colours
- **THEN** it is used and the other colours keep their defaults

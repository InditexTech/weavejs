# Spec Delta

## Purpose

Lets the comment pin drawn on the canvas show the comment author's photo instead of text initials when the host app provides one, without changing the pin for hosts that do not.

## ADDED Requirements

### Requirement: Optional author image source
The comment node model SHALL accept an optional function that returns, for a comment, the URL of the author's image or nothing. The function SHALL be optional, and its absence SHALL NOT change the behavior of any existing pin.

#### Scenario: No image function provided
- **WHEN** the comment node is configured without an author image function
- **THEN** every pin shows the author's initials exactly as before

#### Scenario: Image function returns nothing
- **WHEN** the author image function returns `undefined` for a comment
- **THEN** that comment's pin shows the author's initials

### Requirement: Author image replaces initials once loaded
When the author image function returns a URL and the image has loaded, the pin SHALL show the image in place of the initials, filling the pin's circular avatar area and clipped to that circle.

#### Scenario: Image loaded
- **WHEN** a pin's author image URL has loaded successfully
- **THEN** the pin shows the image inside the circular avatar area and the initials are not visible

#### Scenario: Image is not square
- **WHEN** the loaded image is landscape or portrait
- **THEN** the shorter side fills the circle, the image is centered, the overflow is cropped by the circle, and the image is not stretched

### Requirement: Initials are the placeholder and the fallback
The pin SHALL show the initials while the author image is loading, and SHALL keep showing them if the image fails to load.

#### Scenario: Image still loading
- **WHEN** a pin has an author image URL that has not finished loading
- **THEN** the pin shows the initials

#### Scenario: Image fails to load
- **WHEN** the author image URL fails to load
- **THEN** the pin keeps showing the initials and no error is surfaced to the user

#### Scenario: Image has no usable size
- **WHEN** the loaded image reports no positive width and height (including canvases that expose only `width` and `height`, or none)
- **THEN** the pin keeps showing the initials, and when only `width` and `height` are available they are used for the fit

### Requirement: Avatar is shown in every state where the initials are shown
The avatar SHALL appear wherever the pin shows the author's circular badge: contracted and expanded, and it SHALL move with that badge when the pin expands or contracts.

#### Scenario: Pin expands
- **WHEN** a pin showing an avatar is expanded
- **THEN** the avatar stays inside the circular badge at its expanded position

#### Scenario: Pin contracts
- **WHEN** a pin showing an avatar is contracted
- **THEN** the avatar returns to the contracted badge position

### Requirement: Pin follows the model's image
The pin SHALL reflect the current result of the author image function when the pin is updated.

#### Scenario: Image URL changes
- **WHEN** a pin is updated and the author image function now returns a different URL
- **THEN** the pin shows the new image once it loads, and shows the initials until then

#### Scenario: Image URL removed
- **WHEN** a pin is updated and the author image function now returns `undefined`
- **THEN** the pin shows the initials

### Requirement: Late image loads do not apply to stale pins
An image that finishes loading after its pin was removed, or after the pin's image URL changed, SHALL NOT be applied to the pin.

#### Scenario: Pin removed before load
- **WHEN** a pin is removed while its image is still loading and the load then finishes
- **THEN** no error occurs and nothing is drawn for that pin

#### Scenario: URL changed before load
- **WHEN** a pin's image URL changes while the previous URL is still loading, and the previous load finishes last
- **THEN** the pin does not show the previous URL's image

### Requirement: Images are loaded once per URL
The system SHALL load an author image URL at most once while it is in use by any pin, and SHALL NOT reload a URL that already failed.

#### Scenario: Same author on many pins
- **WHEN** several pins have the same author image URL
- **THEN** the image is fetched once and every pin shows it

#### Scenario: Failed URL
- **WHEN** a URL failed to load and another pin uses the same URL
- **THEN** that pin shows the initials without a new fetch of that URL

### Requirement: Cross-origin handling keeps the canvas exportable
Author images SHALL be requested with a cross-origin mode that does not taint the canvas. That mode SHALL default to anonymous and SHALL be configurable on the comment node.

#### Scenario: Default mode
- **WHEN** the comment node is configured without a cross-origin setting
- **THEN** author images are requested in anonymous cross-origin mode

#### Scenario: Configured mode
- **WHEN** the comment node is configured with a cross-origin setting
- **THEN** author images are requested with that setting

### Requirement: Avatar loading is observable as an async element
While a pin's author image is loading, the system SHALL report it through the Weave async elements mechanism, so a consumer that waits for async elements can wait for the avatar. The wait SHALL end when the image is applied, fails, is no longer needed, or a timeout expires. The timeout SHALL default to 10 seconds and SHALL be configurable on the comment node.

#### Scenario: Load in flight is reported
- **WHEN** a pin starts loading its author image
- **THEN** an async element for that pin's avatar is registered as loading, and it is reported as loaded once the image is applied

#### Scenario: Failed load does not block
- **WHEN** the author image fails to load, or has no usable size
- **THEN** the async element is reported as loaded and the pin shows the initials

#### Scenario: Hanging load does not block
- **WHEN** the author image has not finished loading when the timeout expires
- **THEN** the async element is reported as loaded, the pin shows the initials, and the room is not blocked

#### Scenario: Configured timeout
- **WHEN** the comment node is configured with a load timeout
- **THEN** that value is used instead of the default

#### Scenario: Late image is still shown
- **WHEN** the image finishes loading after the timeout expired and the pin still needs it
- **THEN** the pin shows the image, and the async element is not reported a second time

#### Scenario: Load no longer needed
- **WHEN** the pin is removed, its image URL changes or is removed, or the node handler is destroyed while an image is loading
- **THEN** the pending async element is reported as loaded immediately and exactly once

#### Scenario: Nothing to wait for
- **WHEN** a pin has no image URL, or its image URL is unchanged on update
- **THEN** no async element is registered

### Requirement: Pin background, shape and interactions are unchanged
Showing an avatar SHALL NOT change the pin's shape, size, background colour, hit area, drag behavior, expand/contract behavior or events.

#### Scenario: Interactions with an avatar
- **WHEN** a pin showing an avatar is clicked, dragged, expanded or contracted
- **THEN** it behaves and emits the same events as a pin showing initials

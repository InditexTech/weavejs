# Spec Delta

## Purpose

Lets apps adjust the look of an image node (sharpness, brightness, contrast, saturation, temperature and one-click recolour) by previewing live on the local canvas and then committing a real, full-resolution image, so every renderer, including server-side exports, shows the same result.

## ADDED Requirements

### Requirement: Adjustment values
The system SHALL describe an adjustment as: `sharpness`, `brightness` and `contrast`, each from -100 to 100 with 0 meaning unchanged; `saturation` from 0 to 400 with 100 meaning unchanged; `temperature` from 1500 to 11500 kelvin with 6500 meaning unchanged; `recolor`, either `null` or one of black and white, sepia, washout, or a tint with a colour; an optional `negate` flag, off by default; and a `version`. Values outside a range SHALL be clamped to it, and fractional values SHALL be rounded, before use.

#### Scenario: Neutral adjustment
- **WHEN** an adjustment has every value at its unchanged position and no recolour
- **THEN** applying it returns pixels equal to its input

#### Scenario: Out-of-range value
- **WHEN** an adjustment has `brightness` 250
- **THEN** it is applied as brightness 100

### Requirement: Pixel adjustment is a pure, deterministic function
The system SHALL export a function that applies an adjustment to RGBA pixels given their width and height, with no dependency on a canvas, the DOM or Konva. It SHALL leave the alpha channel untouched. For the same input it SHALL produce identical bytes in every supported browser and in Node.

#### Scenario: Alpha untouched
- **WHEN** a pixel with alpha 128 is adjusted
- **THEN** its alpha is still 128

#### Scenario: Same bytes in browsers and Node
- **WHEN** the same reference image and adjustment are processed in Chromium, WebKit and Node
- **THEN** the resulting bytes are identical

#### Scenario: Wrong buffer size
- **WHEN** the pixel buffer length is not width times height times 4
- **THEN** the function throws an error and does not modify the buffer

### Requirement: Adjustment semantics
Temperature, saturation, recolour, negate, brightness and contrast SHALL be applied in one pass over the pixels, in that order, and sharpness SHALL be applied after it. Saturation 0 SHALL give the luminance of each pixel and saturation 400 four times the distance to it. Black and white SHALL replace each pixel by its luminance; sepia SHALL use the standard sepia transform; washout SHALL give a lighter, flatter and less saturated picture; a tint SHALL keep each pixel's luminance and take hue and saturation from the tint colour. A positive sharpness SHALL sharpen with an unsharp mask and a negative sharpness SHALL blur. The radius of the sharpness effect SHALL scale with the long side of the image, so a reduced copy and the full-resolution image look the same at the same displayed size.

#### Scenario: Brightness
- **WHEN** brightness is increased
- **THEN** every colour channel of a mid-grey pixel is higher and none exceeds 255

#### Scenario: Negate
- **WHEN** negate is on, alone or with a recolour
- **THEN** the red, green and blue channels of the recoloured pixel are inverted and the alpha is unchanged

#### Scenario: Black and white
- **WHEN** the recolour is black and white
- **THEN** the red, green and blue channels of every output pixel are equal

#### Scenario: Resolution independence of sharpness
- **WHEN** an image and a copy of it reduced to half its size are both adjusted with the same sharpness
- **THEN** the reduced result, enlarged back, differs from the full-size result by no more than a documented tolerance

### Requirement: Adjustment props on the image node
The image node SHALL accept optional `adjustments`, `originalImageId` and `originalImageURL` props and SHALL persist them in the node state, the schema and state updates. `adjustments` SHALL be nested, so it never collides with drawing attributes of the node. The props SHALL NOT change the node's size, `imageInfo`, crop or flip.

#### Scenario: Props persisted
- **WHEN** a node is updated with `adjustments`, `originalImageId` and `originalImageURL`
- **THEN** a reloaded room and a collaborator's client have the same values

#### Scenario: Crop and flip preserved
- **WHEN** an adjusted file with the original's pixel size replaces the image of a cropped, flipped node
- **THEN** the crop and the flip are unchanged

### Requirement: Props removed from the state are removed from the node
When an image node is updated with a state that has no `adjustments`, `originalImageId` or `originalImageURL`, the live node SHALL no longer carry them, so that a later move, resize or serialization does not write them back. This SHALL hold for undo of the first Apply, for Reset and for a remote update.

#### Scenario: Undo of the first Apply
- **WHEN** a node that was adjusted is restored by undo to a state without the props, and is then moved
- **THEN** the state written by the move has none of the props

### Requirement: Local live preview
The image node SHALL provide a preview of an adjustment that is drawn on the local canvas only. The preview SHALL NOT be part of the shared state, SHALL NOT be sent to other clients, and SHALL NOT appear in copy and paste, cloning, client exports or server-side exports. It SHALL be computed from the original picture (`originalImageURL` when set, otherwise `imageURL`), so previews never stack on an earlier adjustment. It SHALL be drawn correctly with crop, flip and rotation, with downscaled drawing enabled and disabled, and with node caching enabled. Previewing `null` SHALL remove it.

#### Scenario: Preview is local
- **WHEN** a client previews an adjustment on an image
- **THEN** the shared state is unchanged and other clients draw the image as before

#### Scenario: Exports ignore the preview
- **WHEN** an image is previewed and the page is exported on the client or on the server
- **THEN** the export shows the image without the preview

#### Scenario: Clones ignore the preview
- **WHEN** a clone of a previewed image node is drawn, even on the same stage
- **THEN** it shows the image without the preview

#### Scenario: Preview does not stack
- **WHEN** an already adjusted image is previewed with new values
- **THEN** the preview is the original with the new values, not the adjusted image with the new values on top

#### Scenario: Preview with crop and flip
- **WHEN** a cropped and flipped image is previewed
- **THEN** the preview shows the same crop and flip as the unadjusted image

#### Scenario: Downscaled drawing disabled
- **WHEN** downscaled drawing is disabled and an adjustment is previewed
- **THEN** the preview is drawn

#### Scenario: Preview removed
- **WHEN** the preview is set to `null`
- **THEN** the image is drawn from its current file

### Requirement: Preview lifetime
The preview SHALL be removed when the node is removed, when the node stops being selected, and when the `imageURL` of the node changes (including by a remote update, undo or redo), the last one once the new image has loaded, or has failed to load, so that replacing the file by the adjusted one does not show the unadjusted image for a moment. Removing the preview with `null` while the image of the node is being replaced SHALL wait in the same way. Previewing a new value SHALL replace the previous preview of that node, and values that arrive while another is being computed SHALL be replaced by the newest, which is the one that is finally drawn.

#### Scenario: Node deselected
- **WHEN** a previewed image is deselected
- **THEN** the preview is removed

#### Scenario: File swapped
- **WHEN** the image's `imageURL` changes after Apply
- **THEN** the preview is still drawn while the new file loads, and is removed when the new file is drawn

#### Scenario: Preview removed right after the update
- **WHEN** an app updates the node with the adjusted file and removes the preview before the new file has loaded
- **THEN** the preview is removed when the new file has loaded

#### Scenario: Moved or resized
- **WHEN** a previewed image is moved or resized and its `imageURL` is the same
- **THEN** the preview stays

#### Scenario: Fast slider
- **WHEN** a client previews ten values in quick succession
- **THEN** the last one is the one drawn, and values that did not start to be computed are not drawn

### Requirement: Preview is a no-op without a canvas
On the server and when the browser cannot compute the preview, the preview call SHALL NOT throw and SHALL leave the image as it is.

#### Scenario: Server side
- **WHEN** the preview is requested in a server-side instance
- **THEN** nothing is drawn and no error is raised

### Requirement: Render the adjusted image
The image node SHALL provide a function that renders the adjusted picture at full resolution and returns it as a `Blob`. It SHALL compute from `originalImageURL` when the node has one, otherwise from `imageURL`, so edits never stack. The result SHALL have the pixel size of the original, so `imageInfo`, crop and flip stay valid. The requested type SHALL be honoured when the browser can encode it; JPEG and WebP SHALL default to quality 0.92; PNG SHALL keep the alpha channel. The returned `Blob` SHALL report its real type. The work SHALL NOT run on the main thread when a worker is available.

#### Scenario: Same size and requested type
- **WHEN** a 4032x3024 JPEG image is rendered adjusted as `image/jpeg`
- **THEN** the blob is a JPEG of 4032x3024 pixels

#### Scenario: Computed from the original
- **WHEN** a node has an `originalImageURL` and is rendered with new values
- **THEN** the result is the original with the new values, not the current file with the new values

#### Scenario: PNG keeps transparency
- **WHEN** an image with transparent pixels is rendered adjusted as PNG
- **THEN** the transparent pixels are still transparent

#### Scenario: Default quality
- **WHEN** a JPEG is requested without a quality
- **THEN** it is encoded with quality 0.92

### Requirement: Render limits and failures
The render SHALL reject with a descriptive error, and SHALL NOT return a blank or partial image, when the image has more pixels than the configured limit (16,777,216 by default, the largest canvas iOS Safari creates), when the file cannot be loaded or decoded, and when the image is an animated format that would be flattened. A render that is cancelled or superseded SHALL reject as cancelled.

#### Scenario: Image over the limit
- **WHEN** an image of 48 million pixels is rendered with the default limit
- **THEN** the render rejects with an error that names the limit

#### Scenario: File cannot be loaded
- **WHEN** the original cannot be downloaded
- **THEN** the render rejects with an error and the node is unchanged

#### Scenario: Animated image
- **WHEN** the original is an animated GIF
- **THEN** the render rejects with an error that says the format is not supported

### Requirement: Compare adjustments
The system SHALL export a function that tells whether two adjustments give the same picture, taking missing values as unchanged and clamping and rounding values as when they are applied.

#### Scenario: Same picture written differently
- **WHEN** one adjustment omits a value and the other has its unchanged value
- **THEN** they are equal

### Requirement: Know beforehand whether an image can be adjusted
The image node SHALL tell, without rejecting, whether an image can be adjusted and, when it cannot, give the same reason a render would give. It SHALL read the format from the file itself.

#### Scenario: Animated image
- **WHEN** the original is a GIF
- **THEN** the answer is that it cannot be adjusted, with the reason of an unsupported format

### Requirement: Adjusted files render everywhere
An image node whose `imageURL` points to an adjusted file SHALL be drawn by every renderer, including server-side exports, as it draws any other image, with no adjustment-specific code on the renderer and whatever version of the SDK the renderer runs.

#### Scenario: Server-side export
- **WHEN** a page with an image node that points to an adjusted file is exported server-side
- **THEN** the exported pixels of that image match the adjusted file

### Requirement: Adjust lock survives moving the image
While a user holds the node lock for adjusting (`image-adjust`), moving or resizing the node SHALL NOT release that lock. A drag or transform SHALL release only the lock it took itself.

#### Scenario: Move during adjust
- **WHEN** a user holding an `image-adjust` lock drags the image
- **THEN** the lock is still held after the drag

#### Scenario: Move of several nodes during adjust
- **WHEN** a user holding an `image-adjust` lock drags or transforms several selected nodes
- **THEN** the lock is still held afterwards

#### Scenario: Plain drag
- **WHEN** a user with no lock drags an image
- **THEN** the lock the drag took is released when the drag ends

### Requirement: Existing flows are unchanged
Images without adjustments SHALL load, draw, crop, flip, transform, export and reload as before, with no change in their state and with no extra work.

#### Scenario: Image never adjusted
- **WHEN** an image that was never adjusted is loaded and moved
- **THEN** its state has none of the new props and no preview work is done

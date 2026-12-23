# Spec Delta

## Purpose

Lets users rename a frame in place by double-clicking its title on the canvas, and lets apps open the same editor from their own UI, so frames can be named without a form built by the host app.

## ADDED Requirements

### Requirement: Title editing is opt-in
The system SHALL offer in-place title editing only when the frame node is configured with `titleEdit.enabled` set to `true`. It SHALL default to `false`, and with it off the frame SHALL behave as before: a double-click does nothing and `triggerTitleEdit` does not open the editor.

#### Scenario: Default configuration
- **WHEN** a frame node is created without a `titleEdit` config
- **AND** the user double-clicks the title of a selected frame
- **THEN** no editor opens

#### Scenario: Enabled
- **WHEN** the frame node is configured with `titleEdit: { enabled: true }`
- **AND** the user double-clicks the title of a selected frame
- **THEN** the title editor opens

### Requirement: Double-click on the title opens the editor
When title editing is enabled, a double-click or double-tap on the title strip of a selected frame SHALL open a single-line text input over the title, filled with the current title and with its text selected.

#### Scenario: Double-click on the title of a selected frame
- **WHEN** a frame is the only selected node and the user double-clicks its title strip
- **THEN** a text input appears over the title
- **AND** it contains the current title, selected

#### Scenario: Double-tap on touch
- **WHEN** a frame is the only selected node and the user double-taps its title strip
- **THEN** the title editor opens

#### Scenario: Double-click on the frame body
- **WHEN** the user double-clicks inside the frame body, not on its title strip
- **THEN** no editor opens

#### Scenario: Frame not selected
- **WHEN** the user double-clicks the title of a frame that is not selected
- **THEN** no editor opens

#### Scenario: An editor is already open
- **WHEN** the title editor is open
- **AND** the user double-clicks a title again
- **THEN** no second editor opens

### Requirement: Apps can open the editor
The frame node SHALL expose `triggerTitleEdit` taking a frame instance, so an app can open the editor from its own UI, for example from a "Rename" context-menu entry. It SHALL open the same editor as a double-click and SHALL be ignored when title editing is not enabled or the title is locked by another user.

#### Scenario: Opened from app UI
- **WHEN** title editing is enabled and the app calls `triggerTitleEdit` for a frame
- **THEN** the title editor opens on that frame without requiring a double-click

#### Scenario: Not enabled
- **WHEN** title editing is not enabled and the app calls `triggerTitleEdit`
- **THEN** no editor opens

### Requirement: Saving and cancelling
Pressing Enter or clicking outside the input SHALL save the title. Pressing Escape SHALL cancel the edit. A save SHALL write the title with a single update, trimmed of leading and trailing whitespace. A save of an unchanged title, and any cancel, SHALL write nothing. A save of an empty title SHALL keep the previous title.

#### Scenario: Enter saves
- **WHEN** the user changes the text and presses Enter
- **THEN** the frame's `title` is updated to the trimmed text
- **AND** the editor closes

#### Scenario: Click outside saves
- **WHEN** the user changes the text and clicks outside the input
- **THEN** the frame's `title` is updated and the editor closes

#### Scenario: Escape cancels
- **WHEN** the user changes the text and presses Escape
- **THEN** the editor closes and the frame's `title` is unchanged
- **AND** nothing is written to the state

#### Scenario: Unchanged title
- **WHEN** the user opens the editor and saves without changing the text
- **THEN** nothing is written to the state

#### Scenario: Empty title
- **WHEN** the user clears the text and saves
- **THEN** the previous title is kept

#### Scenario: One undo step
- **WHEN** a title is saved
- **THEN** undoing once restores the previous title

#### Scenario: Selection drag ends outside the input
- **WHEN** the user starts a text-selection drag inside the input and releases the pointer outside it
- **THEN** the editor stays open

### Requirement: Keyboard input stays in the input
Key presses typed in the input SHALL NOT reach the canvas shortcuts. In particular, Backspace and Delete SHALL edit the text and SHALL NOT delete the selected frame.

#### Scenario: Backspace in the input
- **WHEN** the editor is open and the user presses Backspace
- **THEN** a character is deleted from the title text
- **AND** the frame is not removed

### Requirement: Editor follows the canvas
While the editor is open, the input SHALL stay over the title through zoom and pan, at the same visual size as the title, on all supported display configurations: zoomed in and out, with `performance.upscale` on, with `titleSizing` `legacy` or `screen`, and when the stage is inside a shadow DOM. The canvas title SHALL be hidden while the editor is open and visible again when it closes. The input SHALL show the whole title on one line and SHALL NOT truncate it.

#### Scenario: Zoom while editing
- **WHEN** the editor is open and the user zooms the stage
- **THEN** the input stays aligned with the title position and size

#### Scenario: Pan while editing
- **WHEN** the editor is open and the user pans the stage
- **THEN** the input stays aligned with the title position

#### Scenario: Canvas title hidden
- **WHEN** the editor opens
- **THEN** the canvas title is not drawn
- **AND** it is drawn again, with the saved title, when the editor closes

#### Scenario: Long title
- **WHEN** the title is wider than the frame
- **THEN** the input is at least as wide as the whole title and the text is not cut

### Requirement: Title is locked while editing
While a user edits a title, the system SHALL hold a lock on that frame so no other user can open the editor on it, and SHALL release the lock when the editor closes, whether it was saved or cancelled. Node selection SHALL be suspended while the editor is open and restored on close, leaving the edited frame selected.

#### Scenario: Second user
- **WHEN** one user has the editor open on a frame
- **AND** another user double-clicks that frame's title
- **THEN** the second user's editor does not open

#### Scenario: Lock released
- **WHEN** the editor closes by save or cancel
- **THEN** another user can open the editor on that frame

#### Scenario: Selection restored
- **WHEN** the editor closes
- **THEN** the edited frame is selected

### Requirement: Remote updates do not overwrite the draft
While the editor is open, a remote update of the same frame SHALL NOT change the text the user is typing.

#### Scenario: Remote update during editing
- **WHEN** the editor is open with unsaved text
- **AND** another update of the same frame arrives
- **THEN** the text in the input is unchanged

### Requirement: Title edit events
The system SHALL emit `onFrameTitleEditStart` with `{ nodeId }` when the editor opens, and `onFrameTitleEditEnd` with `{ nodeId, title, cancelled }` when it closes. `cancelled` SHALL be `true` for an Escape or a save that wrote nothing because the title was empty, and `false` otherwise. `title` SHALL be the frame's title after the edit.

#### Scenario: Start event
- **WHEN** the editor opens on a frame
- **THEN** `onFrameTitleEditStart` is emitted with that frame's id as `nodeId`

#### Scenario: End after save
- **WHEN** the user saves a new title
- **THEN** `onFrameTitleEditEnd` is emitted with the id, the new title and `cancelled: false`

#### Scenario: End after cancel
- **WHEN** the user presses Escape
- **THEN** `onFrameTitleEditEnd` is emitted with the id, the unchanged title and `cancelled: true`

# Spec Delta

## Purpose

Defines how keyboard and programmatic copy and paste of nodes, text and files read and write the clipboard, what an app receives for an external paste, and what an app is told when the browser blocks clipboard access, so a user whose browser blocks the Clipboard API can still copy and paste with the keyboard and an app can explain the block for menu and button actions.

## ADDED Requirements

### Requirement: Keyboard copy and paste work without clipboard permission
Ctrl/Cmd+C and Ctrl/Cmd+V with the stage focused SHALL copy the selected nodes and paste the clipboard content without calling the asynchronous Clipboard API, so they work when the browser blocks clipboard access.

#### Scenario: Copy and paste nodes with access blocked
- **WHEN** clipboard access is blocked, nodes are selected, and the user presses Ctrl/Cmd+C and then Ctrl/Cmd+V
- **THEN** the nodes are copied (`onCopy` without an error), pasted (`onPaste` with `pastedNodes`), and no clipboard permission is requested

#### Scenario: Paste in another tab
- **WHEN** nodes are copied with Ctrl/Cmd+C in one tab and Ctrl/Cmd+V is pressed in a tab of another Weave app instance
- **THEN** the nodes are pasted, as with the Clipboard API

#### Scenario: Plugin disabled
- **WHEN** the plugin is disabled and the user presses Ctrl/Cmd+C or Ctrl/Cmd+V
- **THEN** nothing is copied or pasted and no event is emitted

### Requirement: Keyboard copy with nothing selected does nothing
A keyboard copy with no node selected SHALL NOT emit `onPrepareCopy` or `onCopy`, and SHALL leave the clipboard unchanged.

#### Scenario: Nothing selected
- **WHEN** no node is selected and the user presses Ctrl/Cmd+C
- **THEN** no copy event is emitted and the clipboard keeps its previous content

### Requirement: Programmatic copy emits onPrepareCopy only for a selection
`copy()` SHALL NOT emit `onPrepareCopy` when no node is selected, because no `onCopy` follows it.

#### Scenario: copy() with nothing selected
- **WHEN** `copy()` is called with no node selected
- **THEN** no copy event is emitted

### Requirement: External content from a keyboard paste reaches the app
A keyboard paste of content that is not Weave data SHALL emit `onPasteExternal` with the pasted text in `text`, the pasted files in `files`, and `items` describing the same content in the shape an app reads from the Clipboard API (`types` and `getType`). The text and files SHALL be available to the handler without any permission and without waiting for an asynchronous read.

#### Scenario: Pasted text
- **WHEN** the user presses Ctrl/Cmd+V with plain text on the clipboard and access blocked
- **THEN** `onPasteExternal` is emitted with that `text`, an empty `files`, and one item with the type `text/plain`

#### Scenario: Pasted screenshot
- **WHEN** the user presses Ctrl/Cmd+V with a single image on the clipboard and access blocked
- **THEN** `onPasteExternal` is emitted with that image in `files` and one item of its image type, and no `text`

#### Scenario: Several files
- **WHEN** the clipboard holds several files
- **THEN** `files` holds all of them, one item per file

#### Scenario: Text and image together
- **WHEN** the clipboard holds text and an image, for example copied from an office document
- **THEN** `onPasteExternal` carries both, in one item whose types include `text/plain` and the image type, so a handler that skips items with text still finds the text

#### Scenario: Position
- **WHEN** an external keyboard paste is emitted
- **THEN** `position` is the centre of the visible stage and `positionCalculated` is `true`, as before

### Requirement: Only Weave data is pasted as nodes
Clipboard text SHALL be treated as Weave data only when it is JSON that holds the Weave payload (`weave` and `weaveMinPoint`). Any other text, JSON included, SHALL be an external paste.

#### Scenario: Unrelated JSON
- **WHEN** the clipboard text is `{"a":1}`
- **THEN** the paste is external: `onPasteExternal` is emitted and no nodes are added

### Requirement: Keyboard paste reports a failed paste
A keyboard paste onto a target that does not accept the nodes SHALL emit `onPaste` with an error whose `cause` is `InvalidPasteTarget`, as `paste()` does, and SHALL NOT throw an uncaught error.

#### Scenario: Frame into a frame
- **WHEN** a frame is copied and the user presses Ctrl/Cmd+V with a frame as the target
- **THEN** `onPaste` is emitted with an error of cause `InvalidPasteTarget` and no node is added

### Requirement: The stage keeps the keyboard focus
After a keyboard copy or paste, whatever its outcome, the stage SHALL have the keyboard focus again, so the next shortcut works without a click.

#### Scenario: External paste
- **WHEN** the user pastes external text with Ctrl/Cmd+V and then presses Ctrl/Cmd+C
- **THEN** the second shortcut is handled by the plugin

### Requirement: Blocked clipboard access in copy() and paste() is one identifiable error
When the browser blocks clipboard access, `copy()` and `paste()` SHALL emit exactly one error event, with an `Error` whose `cause` is `ClipboardAccessBlocked`: `onCopy` for `copy()` and `onPaste` for `paste()`. When the Clipboard API does not exist, for example outside a secure context, the `cause` SHALL be `ClipboardApiUnavailable`. Errors that are neither SHALL be reported unchanged.

#### Scenario: paste() blocked
- **WHEN** access is blocked and `paste()` is called
- **THEN** exactly one `onPaste` is emitted, with an error of cause `ClipboardAccessBlocked`, and no `onPasteExternal`

#### Scenario: copy() blocked
- **WHEN** access is blocked and `copy()` is called with nodes selected
- **THEN** exactly one `onCopy` is emitted, with an error of cause `ClipboardAccessBlocked`

#### Scenario: Clipboard API missing
- **WHEN** the Clipboard API does not exist and `copy()` or `paste()` is called
- **THEN** one error event is emitted with cause `ClipboardApiUnavailable`

#### Scenario: Other failure
- **WHEN** the clipboard read fails for a reason that is not a block
- **THEN** one `onPaste` is emitted with that error unchanged

### Requirement: Paste mode detection is unaffected
`getAvailablePasteMode` SHALL keep returning `clipboard-api-error` when the Clipboard API rejects, including when access is blocked, and `clipboard-api-not-supported` when it is unavailable.

#### Scenario: Blocked
- **WHEN** access is blocked and `getAvailablePasteMode` is called
- **THEN** it returns `clipboard-api-error`

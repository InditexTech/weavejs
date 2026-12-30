# Design

## Context

Each custom guide is a draggable, listening Konva line. Selection, hover, dragging, arrows and deletion all start from pointer events on that line.

## Decisions

**Locked lines ignore the pointer** (`listening: false`, `draggable: false`) instead of guarding each handler. Every hit test (selection, tools, context menu) then reaches what is under the guide. Snapping and ruler marks read the guide data, so they are unaffected.

**Hover and drag attempt use geometry.** As the line gets no events, the pointer's distance to it is compared with half its hit width.

**The plugin owns the lock.** The guides manager does not exist before the plugin initializes and is replaced on `switchRoom()`. Plugin and manager share one object holding the flag. The lock is not persisted: an app that creates a new instance sets it again.

**`selectGuide` ignores custom guides while locked,** which also keeps arrow keys and Delete away. `saveCustomGuide`, `editCustomGuide`, `deleteGuide` and paste still apply.

**A drag attempt** is a press on empty canvas (or the empty area of a frame) within the hit width of a guide, with the primary button or one finger, the selection tool or no tool, and no space-bar pan, that moves more than 4 px (mouse) or 8 px (touch or pen). It only reports: the selection area still starts.

**Locking during a drag** stops the drag without a pointer event, which already writes nothing.

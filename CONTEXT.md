# Weave.js context

Domain language for contributors. The user-facing counterparts are the docs glossary and architecture pages.

## Language

**Weave instance**: The runtime object (`Weave`) that owns a stage, the registered nodes, actions and plugins, and a store connection.

**Node**: A canvas building block (rectangle, text, image, frame, sticky note, ...) with its own rendering and interaction hooks. Custom nodes extend `WeaveNode`.

**Action**: A user-interaction handler (a tool such as rectangle-tool or selection-tool) that runs while active and changes the document through the instance. Custom actions extend `WeaveAction`.

**Plugin**: An extension that adds canvas behavior or rendering without touching the core (zoom, snapping, selection, presence). Custom plugins extend `WeavePlugin`.

**Store**: The shared-state transport abstraction (WebSockets, Azure Web PubSub, Standalone) that keeps the room's document in sync.

**Room**: The collaborative session: users, shared canvas state, presence and awareness are scoped to it.

**Stage**: The root node of the canvas tree that structures layers and elements.

**Layout unit**: A node an arrange operation (align, distribute, match size or a layout) moves or resizes as one piece: a selected node, or a selected frame or group with everything in it. Connectors, measure lines, comments, locked or hidden nodes and nodes another user is editing are never layout units. The units of one operation share one container: the open board, one frame or one group, or are each directly inside a frame.

**Reference**: What an arrange operation places the layout units against: the box enclosing them, the frame of each one, a chosen unit that stays put, or a rectangle in board coordinates. Across frames, positions count from the top-left corner of each frame.

**Layout**: An arrange operation that gives every layout unit a new place from a rule, such as a grid, rather than from a shared edge or spacing.
**Reading order**: Rows from top to bottom and, in a row, left to right. A row holds the units in line with each other, taken from the top.

**CRDT**: The conflict-free replicated data type model (Yjs) underlying real-time sync.

**Agent artifacts**: The Markdown pages, chunks, manifest and page index the docs build publishes under `_agent/` for coding agents.

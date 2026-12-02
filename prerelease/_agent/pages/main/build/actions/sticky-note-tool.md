# Sticky Note Tool

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/sticky-note-tool/

![The Sticky note tool is picked and dragged out with the crosshair and the note is created empty and then its text is typed](https://inditextech.github.io/weavejs/prerelease/main/_images/actions/sticky-note-tool-poster-light.png)

## Introduction

This action enables users to create new sticky note nodes on the canvas by clicking, touching, or dragging.

## Dependencies

This action needs registered on the Weave instance the following element:

- [Sticky Note](../nodes/sticky-note.md) node

## Usage

### Import the Action

Start by importing the action:

```ts
import { WeaveStickyNoteToolAction } from "@inditextech/weave-sdk";
```

### Register the Action

Then register the action on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveStickyNoteToolAction(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Setup the action trigger

Setup on a button or any element on the UI the user can interact with on the action event:

```ts
instance.triggerAction("stickyNoteTool");
```

For example on a button on React:

```tsx
import React from "react";
import { useWeave } from "@inditextech/weave-react";

const MyStickyNoteToolTriggerComponent = () => {
  const instance = useWeave((state) => state.instance);

  const triggerTool = React.useCallback(() => {
    instance.triggerAction("stickyNoteTool");
  }, [instance]);

  return <button onClick={triggerTool}>Sticky Note Tool</button>;
};
```

### Trigger the action

Finally a user triggers the UI element that launches the action.

When active the user can:

- **Click** or **Touch** on the canvas (or drag less than 20 px) to place a sticky note at its default size (`200x200` px).
- **Click & drag** to define a custom sticky note size, clamped to a minimum of `120x120` px (`MIN_STICKY_NOTE_SIZE`).
- Hold **Shift** while dragging to constrain the note to a square (`1:1`).
- Hold **Alt/Option** while dragging to draw outward from the initial click as the center.
- Hold **Shift + Alt/Option** to draw a centered square sticky note.
- Press **Escape** while dragging to cancel placement before releasing the pointer.

Once placed, the sticky note is added to the canvas and automatically selected so users can move, resize, or double-click to edit its text right away.

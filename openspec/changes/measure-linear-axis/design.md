# Design

## Decisions

- **Axis choice stays in the tool.** The node already stores `direction: 'horizontal' | 'vertical'`; only the tool's `WeaveMeasureToolDirection` grows.
- **One placement function** serves the preview and the created measure, so what is shown is what is saved.
- **The tight rule lives in `getMeasureLayout`**, so rendering, the preview, the separation handle and the frame-fit bounds all follow it. The layout returns `tight` for the node to draw one-sided ticks.
- **The threshold is half the text box height**: below it an inline box would cross the measured points. Arrow and dot ends are left as they are.
- **The side of the node is read at the second click**, before the snap session is cleared for the offset step.
- **`Alt` default is prevented** while a point is being picked, so it does not focus the browser menu.

## Risks / Trade-offs

- Existing measures with a small separation look different when loaded. Accepted.
- The separation handle still sits on the line and can overlap the node while the measure is selected. Accepted.
- Some Linux window managers capture `Alt` + click; holding `Alt` while moving and releasing it is not enough there, use a fixed direction.

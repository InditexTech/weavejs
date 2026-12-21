# Design

## Context

The title is a `Konva.Text` with `width = frameWidth`, word wrap and a fixed height (the strip). The strip height is `measured + 2*titleMargin/zoom`, computed once at first render with the zoom of that moment; `onUpdate` and `onZoomChange` never recompute it consistently. The frame clip, the title hit region and the export rect all assume the title is as wide as the frame. `GroupFrame.getClientRect` uses the container area, not the title. See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:**
- One place computes the title layout, used on render, update and zoom change.
- Full single-line title, with hit region, clip and export extent following it.
- Optional constant on-screen size, based on 100% zoom.

**Non-Goals:**
- A maximum scale or any title truncation.
- Per-frame (state) sizing: it is an app viewing choice, so it is node config.
- Changing selection outline, snapping or drop-target geometry.

## Decisions

- **A `layoutTitle()` closure created in `onRender`, exposed on the frame as `frame.layoutTitle`.** It sets the font size, text, strip height, `y`, the selection-area `hitFunc` (edge band, title width) and the clip. `onUpdate` and `onZoomChange` call it. Alternative: recompute in each place, which is what drifted before.
- **Scale factor `1/zoom` for `screen`, `1` for `legacy`.** `strip = (measuredAtBase + 2*titleMargin) * factor` and `fontSize = base * factor`. `legacy` no longer reads the zoom, which removes the render-zoom dependency.
- **Measure at the base font size once per displayed text and scale.** Avoids `measureText` on every zoom tick for every frame. Text width and height are taken as linear in font size.
- **No fixed text width, `wrap: 'none'`, no ellipsis.** The title width is the measured text width. Alternative: ellipsis at the frame width; rejected, the full title was requested.
- **Hit strip width `max(frameWidth, titleWidth) + borderWidth`.** The whole visible title is clickable. The trade-off: a very wide title can cover a neighbor's area; z-order resolves it, as for any node.
- **Clip width `max(frameWidth, titleWidth) + 2*pad`**, only when the frame is clipped, as the zoom listener already does.
- **Export width `max(containerArea.width, title.width)`.**
- **Newlines shown as spaces for display only.** The strip has one line of height.
- **No maximum scale in `screen`.** It was discussed and left out; it can be added later as an option without breaking anything.

## Risks / Trade-offs

- [Existing frames with long titles look different: no more wrapping or cutting] → Called out in the proposal as a visual change; `legacy` keeps the constant size in canvas units.
- [Frames created zoomed out get a smaller gap after reload than they showed at creation] → That is the intended fix: the gap is the same in both cases.
- [`screen` at 1% zoom makes the title very wide in canvas units, and its hit region, clip and export extent with it] → Accepted for now; add a maximum scale if it causes problems.
- [`layoutTitle` on every zoom tick for every frame] → Cached base measurement keeps it to arithmetic.

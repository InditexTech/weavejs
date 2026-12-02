# WeaveBrushToolAction

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/actions/brush-tool/

## Overview

The [WeaveBrushToolAction](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/actions/brush-tool/brush-tool.ts) class that enables users to draw freeform strokes on the canvas using a brush tool. It lets users click and drag across the canvas to create a smooth, continuous path—perfect for sketching, annotating, or freehand drawing within a collaborative environment.

Each stroke is recorded as a [WeaveLineNode](../nodes/line.md), synchronized across all connected users in real time.

The class extends the [WeaveAction](action.md) class.

## Name

This action `name` property value is `brushTool`.

## Type

This node `nodeType` property value is `stroke`.

## Import

```shell
import { WeaveBrushToolAction } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveBrushToolAction(params?: WeaveBrushToolActionParams);
```

## TypeScript types

```ts
type WeaveBrushToolActionProperties = {
  interpolationSteps: number; // Number of steps for interpolation
  simplifyTolerance: number; // Douglas-Peucker tolerance applied on stroke finalize
  finalizeMaxDeviationPx: number; // Largest px difference between the stroke as drawn and as saved
  catchUpMs: number; // Time the end of a stabilized stroke takes to reach the pen
  input: WeaveBrushInputConfig; // Input profiles, see "Input profiles"
};

type WeaveBrushToolActionParams = {
  config: WeaveBrushToolActionConfig; // every field is optional, profiles accept partial objects
};

type WeaveBrushInputProfileKey =
  | "mouse"
  | "touch"
  | "pen.applePencil"
  | "pen.desktop";

type WeaveBrushInputConfig = {
  resolveProfile?: (info: WeaveBrushPointerInfo) => WeaveBrushInputProfileKey;
  forceProfile?: WeaveBrushInputProfileKey | null;
  profiles: Record<WeaveBrushInputProfileKey, WeaveBrushInputProfile>;
};

type WeaveBrushPointerInfo = {
  pointerType: string; // "mouse" | "touch" | "pen" | ""
  platform: string; // "ipad" | "ios" | "mac" | "windows" | "android" | "linux" | "unknown"
  persistentDeviceId?: number; // only where the browser reports it
};
```

## Parameters

For `WeaveBrushToolActionParams`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `config` | `WeaveBrushToolActionConfig` | Required | Config parameters for the tool. Every field is optional; a partial profile is merged over the legacy profile. |

For `WeaveBrushToolActionProperties`:

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `interpolationSteps` | `number` |   | `10` | Number of interpolation steps for smooth curve on touch devices. |
| `input` | `WeaveBrushInputConfig` |   | legacy profiles | Per-device input profiles, see [Input profiles](#input-profiles). |
| `simplifyTolerance` | `number` |   | `0.5` | Tolerance, in canvas units, of the Douglas-Peucker simplification applied once when a stroke is finalized. While a stroke is being drawn every recorded sample is rendered; on release the point list is simplified before being persisted, so this value governs how much fidelity a finished stroke gives up. Lower values keep a finished stroke closer to the path drawn, at the cost of more points stored per stroke. See also `finalizeMaxDeviationPx`, which bounds the difference as the stroke is drawn. |
| `finalizeMaxDeviationPx` | `number` |   | `0.25` | Largest difference, in screen pixels, between a stroke as it was drawn and as it is saved, for a thin line. A profile can set its own with `finalize.maxDeviationPx`. `0` saves what the finishing step leaves, as releases before this setting did. See [Keeping the saved line faithful](#keeping-the-saved-line-faithful). |
| `catchUpMs` | `number` |   | `90` | Time, in milliseconds, the end of a stabilized stroke takes to glide to the pen’s position when the pointer is released, before the stroke is saved. `0` completes it at once. See [Stabilizing the pen position](#stabilizing-the-pen-position). |

## Input profiles

The tool resolves one input profile for each stroke, from the first event of the stroke, and uses it until the stroke ends. A profile groups the settings for capturing samples, pressure, position stabilizing, finishing the stroke and (for fingers) a gesture guard.

| Profile | Chosen when | Typical device |
| --- | --- | --- |
| `mouse` | pointer type `mouse`, or any unknown or empty pointer type | Mouse, trackpad |
| `touch` | pointer type `touch` | Finger |
| `pen.applePencil` | pointer type `pen` on an iPad | Apple Pencil |
| `pen.desktop` | pointer type `pen` on any other platform | Wacom, Surface Pen, other desktop pens |

> **Note**
> A tablet whose driver does not expose pen input to the browser (for example Wacom with *Use Windows Ink* turned off on
> Windows) reports itself as a `mouse`, with a constant pressure. The tool cannot tell, and uses the `mouse` profile.

Every profile starts as the **legacy** profile, which reproduces the behaviour the tool had before profiles existed, point for point. Without any `input` configuration, strokes are recorded exactly as in earlier releases.

### Choosing the profile

The profile is chosen in this order:

1. `forceProfile`, when set.
2. `resolveProfile`, when the application provides it. A resolver that throws or returns an unknown key is ignored.
3. The automatic choice from the table above.

```ts
new WeaveBrushToolAction({
  config: {
    input: {
      // Treat every pen as a desktop pen.
      resolveProfile: (info) => (info.pointerType === "pen" ? "pen.desktop" : "mouse"),
    },
  },
});
```

### Profile settings

| Group | Setting | Legacy value |
| --- | --- | --- |
| `capture` | `source` `legacy` \| `coalesced`; `clock` `now` \| `event`; `minMovePx`; `predicted` `off` \| `tail`; `event` `pointermove` \| `pointerrawupdate`; `shiftLock` | `legacy`, `now`, `0`, `tail`, `pointermove`, `false` |
| `pressure` | `synth` `off` \| `velocity`; `zero` `legacy` \| `keep` \| `holdLast`; `filter` `legacy` \| `timeEma` \| `oneEuro` \| `none`; `timeConstantMs`; `oneEuro`; `floor`; `start` `backfill` \| `average` \| `none`; `startSamples`; `end` `backfill` \| `none` | `off`, `legacy`, `legacy`, `40`, `{ minCutoff: 1, beta: 0.01 }`, `0.15`, `backfill`, `3`, `backfill` |
| `stabilizer` | `type` `none` \| `oneEuro` \| `pulledString` \| `streamline`; `minCutoff`; `beta`; `dCutoff`; `radiusPx`; `amount`; `zoomAware`; `catchUpOnEnd` | `none` |
| `finalize` | `mode` `dp` \| `dpPressure` \| `bezierFit` \| `none`; `tolerance`; `toleranceUnit` `canvas` \| `screen`; `pressureWeight`; `resampleSpacingPx`; `maxDeviationPx` | `dp`, the tool-level `simplifyTolerance`, `canvas`, the tool-level `finalizeMaxDeviationPx` |
| `touchGuard` | `waitMs`; `movePx`; `cancelOnSecondTouch`; `ignoreAfterPen` | no wait, no guard |

> **Note**
> The modes other than the legacy ones are introduced progressively. A setting whose mode is not implemented yet behaves
> as the legacy mode. Everything below is implemented except `capture.event`, which still reads pointer moves.

### Locking a line with Shift

With `capture.shiftLock: true`, holding Shift while drawing with a mouse or a trackpad draws a straight line at one of eight headings (every 45 degrees). Without it, which is the default, Shift does nothing.

1. The anchor is where the stroke was when Shift went down.
2. While the pointer is less than 16 screen pixels from the anchor the stroke follows the pointer.
3. From 16 pixels on, the heading nearest to the direction of the pointer is chosen and kept, and every position is projected onto the line through the anchor along it. The 16 pixels are on screen, so zoom does not change them.
4. Releasing Shift ends the lock and the stroke follows the pointer again. Pressing it again anchors a new line where the stroke is.

The lock is applied before the stabilizer, so a stabilized stroke follows the line too. Touch and pen strokes are never locked, whatever the profile says. The instruments turn the lock on for the mouse profile.

### Capture and pressure modes

#### Capturing every pen sample

With `capture.source: "legacy"` the tool records one position per pointer event. A pen reports many samples between two animation frames and browsers deliver them batched ("coalesced") in a single event, so the legacy mode discards most of the path: only the event’s final position is kept, and every other sample in the batch lands on it.

With `capture.source: "coalesced"` every batched sample becomes a stroke point at its **own** position, pressure and time, in the order reported. An event without a batch is one sample. Positions are computed from each sample’s client coordinates and the container’s transform, so zoomed, panned and nested containers are handled and no shared stage state is changed.

- `capture.minMovePx` skips samples closer than this many screen pixels to the last recorded one.
- `capture.predicted: "tail"` draws the browser’s predicted position ahead of the pen as a provisional point. It is replaced by the next real samples and removed when the stroke ends. `"off"` never draws it.
- `capture.clock: "event"` measures the time between samples with the time each sample’s own event reports, instead of the time the tool happens to process it. Processing a batch in one step then does not change the smoothing; with `"now"` all samples of a batch look simultaneous. Where an event reports no usable time, the processing time is used. When the profile has a stabilizer (`stabilizer.type` is not `none`) predicted samples are skipped: the stabilizer keeps a state that follows the pen, and a guess that is dropped on the next real sample would still bend it, and with it the real line.

#### Zero pressure

| `pressure.zero` | A pen reporting a pressure of 0 |
| --- | --- |
| `legacy` | Replaced by 0.5. This makes the width jump up as the pen lifts. |
| `keep` | Recorded as 0, then limited by `pressure.floor`. |
| `holdLast` | Replaced by the last non-zero reading, or 0.5 when there is none. |

Mouse, trackpad and finger input never report pressure and always record 0.5, whatever this setting says.

#### Pressure from the pointer speed

A mouse or a finger reports no pressure, so every point is recorded with 0.5 and a stroke has the same width everywhere. With `pressure.synth: "velocity"` the pressure of each point is derived from how fast the pointer moves: it falls as the pointer speeds up, so a fast stroke is thinner than a slow one, like a pen drawn quickly.

- The speed is measured in **screen** pixels per millisecond, so the same movement gives the same pressure at every zoom level.
- The value is saved in the stroke’s points as they are captured, so simplification and every viewer see the same widths.
- It applies only where no pressure is reported. A pen keeps its own pressure, whatever this setting says.
- The result goes through the profile’s pressure filter, like a real reading. Use `capture.clock: "event"` so the time between samples is the one the browser reports; with `"now"` the samples of a batch look simultaneous.

#### Pressure filters

| `pressure.filter` | Behaviour |
| --- | --- |
| `legacy` | Velocity-adaptive smoothing. Its factor depends on how fast the pen moves and on how often events arrive, so the same stroke is smoothed differently at 133 Hz and at 240 Hz. |
| `timeEma` | Exponential smoothing with the time constant `pressure.timeConstantMs`. The result does not depend on the report rate. |
| `oneEuro` | One Euro filter: smooths slow changes and follows fast ones. Tune `pressure.oneEuro.minCutoff` first (lower removes jitter, adds lag), then `pressure.oneEuro.beta` (higher removes lag at speed). |
| `none` | Readings are recorded as reported, limited by `pressure.floor`. |

The first movement reading of a stroke seeds every filter; the pointer-down reading never does, because it is frequently an unreliable contact spike. Filter state is never carried over from the previous stroke, and a non-finite reading is recorded as 0.5 and cannot corrupt the filter.

#### First and last point

| `pressure.start` | First point’s pressure |
| --- | --- |
| `backfill` | Replaced by the first real movement reading. |
| `average` | Replaced by the mean of the first `pressure.startSamples` movement readings, refined as each arrives. |
| `none` | Left as the contact reading. |

Predicted samples never change the first point. `pressure.end: "backfill"` gives the last point the pressure of the one before it, because a lift-off reading is as unreliable as the contact reading; `"none"` keeps it.

### Stabilizing the pen position

`stabilizer.type` smooths the pen position while drawing. It never changes the pointer-down position, and every type starts from it.

| `stabilizer.type` | Behaviour |
| --- | --- |
| `none` | Positions are recorded as reported. |
| `oneEuro` | One Euro filter on the position: slow movement is smoothed, fast movement is followed closely. See [Tuning the One Euro filter](#tuning-the-one-euro-filter). |
| `pulledString` | The recorded point is held back on a leash of `stabilizer.radiusPx`. It only moves when the pen pulls the string taut, so tiny movements leave no mark and tight curves are rounded. |
| `streamline` | The recorded point eases towards the pen with a time constant proportional to `stabilizer.amount` (0 follows the pen exactly, 1 is about 80 ms). The result does not depend on how often samples arrive. |

Distances are **screen pixels** when `stabilizer.zoomAware` is on, so the effect on screen is the same at every zoom level. With it off they are canvas units, and a stroke drawn zoomed out is smoothed more strongly on screen than one drawn zoomed in.

A stabilized stroke lags behind the pen: by a few px with the `pulledString` leash or a One Euro filter with a quick speed filter (see `stabilizer.dCutoff`), and by 15 px or more at the pace of a quick stroke with the other settings. With `stabilizer.catchUpOnEnd` on, the stroke is completed at the position where the pen was lifted. With it off the stroke ends where the stabilizer had reached.

The stroke is completed along the way the pen went since the point of its path nearest to the end of the line, not with a straight segment. A straight segment has a direction the pen never went in, and a nib or a taper, which follow the direction and the end of the line, would draw it as a different stroke. The way is moved by what the line was off it, less and less, so it is exact at the last position. If the pen has not been kept long enough to reach back to the line (more than about 32 screen pixels, or 64 samples), the stroke is completed with a straight segment.

When the pen lifts, the end of the line glides along that way over the tool’s `catchUpMs` (90 ms by default), fast at first and slowing as it arrives, and the stroke is saved when it has. The points saved are the same as if it had been saved at once. The stroke is saved at once, with no glide, when:

- `catchUpMs` is `0`,
- the line is less than 1.5 screen pixels from the pen, or the stroke has no stabilizer,
- the next stroke starts, or the tool is left, while it glides,
- the browser has no animation frames.

The stroke reaches the document up to `catchUpMs` after the pointer lifts. The pointer moving after it lifted does not change the stroke.

#### Tuning the One Euro filter

The filter has two settings, `stabilizer.minCutoff` and `stabilizer.beta`. Tune them in this order:

1. Set `beta` to `0` and `minCutoff` to about `1`.
2. Hold the pen almost still, or move it slowly, and lower `minCutoff` until the jitter is gone. Lower values remove more jitter and add more lag.
3. Move the pen quickly in different directions and raise `beta` until the line keeps up. Start with a very small value (`0.001`) and change it by factors of 10. Higher values remove more lag at speed.

A slow-speed jitter problem means `minCutoff` is too high; a high-speed lag problem means `beta` is too low. With `beta: 0` the filter is a plain low-pass filter and lags by about `speed / (2 * pi * minCutoff)`: at 400 px/s and 1 Hz that is 64 px.

The filter measures the speed through a low-pass filter of its own, whose cutoff is `stabilizer.dCutoff` (1 Hz by default). That is slow: a stroke that starts fast, or turns, is followed with the smoothing of a slow one for the first 100 to 200 ms, and the line lags 15 px or more, which shows when the pen is lifted. Raise `dCutoff` to 8 to 15 to measure the speed quickly. The line then keeps within a few px of the pen at any pace, and a slow stroke is smoothed as before. Measured with a mouse, `minCutoff` `4` and `beta` `0.04`: 15 px of lag at the end of a quick stroke with `dCutoff` `1`, 4 px with `12`; and the line strays 1 px from the path the pen followed, where it strayed 4 px. The pen, the fountain pen and the brush use `12`.

### Finishing a stroke

When a stroke ends its points are reduced before they are saved. `finalize.mode` selects how:

| `finalize.mode` | Behaviour |
| --- | --- |
| `none` | Every recorded point is kept. |
| `dp` | Douglas-Peucker simplification of the positions (the legacy mode). Pressure is ignored, so a change of pressure along a straight path is lost. |
| `dpPressure` | The same, but a point is also kept when its pressure differs from the pressure interpolated along the reduced path by more than `finalize.tolerance / finalize.pressureWeight`. |
| `bezierFit` | Fits smooth cubic Bézier curves through the stroke, within the tolerance, and samples them back to points every `finalize.resampleSpacingPx`. The first and last points are kept exactly. Hand shake smaller than the tolerance disappears and the line is smooth, like the Fidelity setting of vector drawing tools. |

`finalize.tolerance` is in canvas units with `finalize.toleranceUnit: "canvas"` (the legacy behaviour; empty uses `simplifyTolerance`). With `"screen"` it is in pixels, converted with the zoom in force when the stroke ends, so the same setting gives the same on-screen fidelity at every zoom level. `finalize.pressureWeight` is then in pixels per unit of pressure.

> **Note**
> The finishing step reduces the points, and the stroke is then drawn through fewer points, so the line can move when the
> pointer is released, and the width with it. `bezierFit` and a large tolerance move it more. [Keeping the saved line faithful](#keeping-the-saved-line-faithful)
> bounds that, whatever the mode.

#### Keeping the saved line faithful

By default a saved stroke is kept within a quarter of a screen pixel of the stroke as it was drawn. The tool’s `finalizeMaxDeviationPx` sets how much, in screen pixels, for a thin line, and a profile can set its own with `finalize.maxDeviationPx` (empty uses the tool’s). `0` disables additional refinement and saves what the finishing step leaves. A single tap stays centered on the pointer position, and padding a straight horizontal or vertical stroke’s box does not move its ink, even with refinement disabled.

How it works:

- The result of the finishing step is drawn, and compared with the stroke as it was drawn, the way strokes are drawn: the largest distance between the two lines, or between their widths, counts. A result within the bound is saved as it is. A finishing step of `none` is left as it is, since it keeps every point.
- Otherwise the stroke is rebuilt from the drawn points. It starts from a coarse pressure-aware simplification and adds, pass after pass, the drawn point nearest to each place where the saved line is farthest from the drawn one, until none is. Points are added only where the line needs them, so a smooth stroke stays small. This also replaces a fitted curve that overshoots the drawn line, which `bezierFit` does now and then.
- Where the lines part even though the points there are already as close as they come, as at a sharp turn, the drawn points around the place are kept.
- If no set of points matches, or the work takes longer than 80 ms, every drawn point is kept. The saved stroke then looks exactly as it did.
- The bound is in screen pixels, at the zoom in force when the stroke ends, so it looks the same at every zoom level.
- It is the bound for a thin line. A broad stroke may move by 5% of its width, never less than the bound and at most four times it, because a shift that is a visible part of a hairline is not on a 20 px stroke.

What it costs: the stroke is saved with as many points as the bound needs, never more than were drawn. A smooth, stabilized stroke needs about as many as `dpPressure` leaves. One drawn with a mouse, whose positions are whole pixels, needs more, up to about five times the points the default finishing step leaves for a hairline, since the wobble of the drawn line is part of what is kept. A broad stroke needs fewer. Raise the bound, or set it to `0`, to save fewer points.

> **Note**
> Measured through the brush tool and the stroke renderer, with the bound off between 2 and 54% of the ink of a stroke
> visibly changes on release for the instruments, and 5 to 13% for the brush with no instrument, depending on the width of the
> line; with the default bound it is 1 to 4% for both.

### Fingers: the touch guard

A finger that touches down may be the start of a pinch or a pan rather than a stroke. The `touch` profile can hold a finger stroke back until it is clear:

- `touchGuard.waitMs` is how long to wait, and `touchGuard.movePx` how far (screen pixels) the finger may move, before the stroke is committed. Whichever comes first commits it. With both at `0`, the default, strokes start immediately.
- While waiting, a second finger landing cancels the stroke without leaving any mark (`touchGuard.cancelOnSecondTouch`).
- Once committed, the stroke starts at the point where the finger first touched down and the path held back during the wait is kept, so nothing is lost.
- A finger that lifts before the wait ends draws a dot.
- `touchGuard.ignoreAfterPen` stops finger input from drawing once a pen has been used, until the tool is activated again.

The guard needs `capture.source: "coalesced"` to keep the held-back path; otherwise the stroke starts at the touch-down point and continues from the current position.

A stroke that is in progress when a pinch begins ends when the finger that drew it lifts. Another finger lifting, for example the second finger of the pinch, does not end it.

### Recording how a stroke was drawn

While the lab plugin is active, each new stroke carries an `inputMeta` property with the `profile` that drew it, the `preset` that profile held (`legacy`, a preset id, `custom` when it was changed on its own, or `imported`) and the `scenario` in force. Without the plugin no such property is saved. `getPresetId(key)` and `getScenarioId()` expose the same values.

### Changing a profile at runtime

The action exposes methods to read and change profiles while the application is running, without recreating the tool. A change applies from the **next** stroke; a stroke in progress keeps the configuration it started with.

| Method | Description |
| --- | --- |
| `getInputProfile(key)` | Returns a copy of a profile’s current configuration. |
| `setInputProfile(key` | Merges a partial configuration into a profile. Returns `{ applied, errors }`. |
| `setForcedProfile(key \| null)` | Forces a profile for every stroke, or restores automatic resolution with `null`. |
| `setProfileResolver(resolver \| undefined)` | Replaces the automatic resolution, or restores it with `undefined`. |
| `getActiveProfileKey()` | Key of the profile of the stroke in progress, or of the last stroke. |

```ts
const brush = weave.getActionHandler<WeaveBrushToolAction>("brushTool");

brush.setInputProfile("pen.desktop", { pressure: { floor: 0.05 } });
brush.setForcedProfile("pen.desktop");
```

## Instruments

An **instrument** is a named pen preset that sets the look, opacity, blend mode, and input profiles for new strokes. By default, the brush uses legacy capture and no custom look, with [saved-line fidelity](#keeping-the-saved-line-faithful) still enabled.

The previews show different mouse gestures at the same configured stroke width (18) and zoom (100%). The upper Pencil stroke was drawn more slowly than the lower one. The Highlighter sample shows how two yellow strokes blend where they overlap.

| Instrument | Preview | Character |
| --- | --- | --- |
| Pencil `pencil` | ![Two pencil strokes of the same curve with a wider slow stroke above a thinner fast stroke](https://inditextech.github.io/weavejs/prerelease/sdk/_images/brush-instruments/pencil.png) | A fine line that thins with mouse or touch speed. Pens keep their own pressure. Finished with `dpPressure`. |
| Pen `pen` | ![A smooth variable-width pen loop with a short rounded end](https://inditextech.github.io/weavejs/prerelease/sdk/_images/brush-instruments/pen.png) | A smooth line with a rounded end taper of half the stroke width (at least 2 px). One Euro smoothing with `dCutoff` `12` follows fast motion; `bezierFit` finishes the stroke. |
| Brush `brush` | ![A full curved brush stroke that swells in the middle and tapers at both ends](https://inditextech.github.io/weavejs/prerelease/sdk/_images/brush-instruments/brush.png) | A soft line that swells and tapers at both ends, with subtle width variation. The base minimum is 40% of the stroke width before taper and variance. The tapers are 0.75 and 1.5 stroke widths long and use the default blunt shape. Uses the Pen’s speed filter cutoff and `bezierFit`. |
| Fountain pen `fountainPen` | ![A fountain pen zigzag with alternating thin and thick diagonals](https://inditextech.github.io/weavejs/prerelease/sdk/_images/brush-instruments/fountain-pen.png) | Thick across the nib and thin along it (`nibAngle` `-45`, `nibContrast` `0.7`). Uses the Pen’s mouse profile and curve fitting. |
| Fineliner `fineliner` | ![A wavy fineliner stroke that stays the same thin width through every bend](https://inditextech.github.io/weavejs/prerelease/sdk/_images/brush-instruments/fineliner.png) | A thin, uniform line with round ends. |
| Marker `marker` | ![A broad opaque marker stroke stepping upward with round ends](https://inditextech.github.io/weavejs/prerelease/sdk/_images/brush-instruments/marker.png) | A broad line with round ends that thins by up to 12% with mouse or touch speed. A 6-screen-pixel pulled string smooths it; `dpPressure` finishes it. |
| Highlighter `highlighter` | ![Two translucent yellow highlighter strokes with a darker overlap](https://inditextech.github.io/weavejs/prerelease/sdk/_images/brush-instruments/highlighter.png) | A broad, uniform line with round ends, opacity `0.75`, and the `multiply` blend mode. An 8-screen-pixel pulled string smooths it. |

| Method | Description |
| --- | --- |
| `setInstrument(id)` | Selects an instrument. Returns `{ applied, errors }`; an unknown id changes nothing. |
| `getInstrument()` | The selected instrument, `custom` when its look or a profile was changed on its own afterwards, or `null`. |
| `getInstruments()` | The ids that can be selected. |

```ts
const brush = weave.getActionHandler<WeaveBrushToolAction>("brushTool");

brush.setInstrument("highlighter");
brush.getInstrument(); // "highlighter"

brush.setLook({ spacingPx: 3 });
brush.getInstrument(); // "custom"
```

- Every instrument turns the Shift lock on for the mouse profile, see [Locking a line with Shift](#locking-a-line-with-shift).
- Selecting an instrument **replaces** the look and the `mouse` and `touch` profiles with the legacy ones plus the instrument’s changes, so the result never depends on the instrument selected before. The pen profiles are left as they are.
- Distances along the stroke, such as the tapers of the `brush`, are scaled to the `strokeWidth` in force when the instrument is selected. Set the width first, or select the instrument again after changing it.
- It also sets the `opacity` and `globalCompositeOperation` of new strokes, overriding values set with `updateProps`. The selection survives activating the tool again.
- A stroke in progress keeps the settings it started with, and strokes already drawn keep the look they were saved with.
- Clearing the look with `setLook(null)` or applying a scenario leaves no instrument selected.
- `exportConfig()` includes the selected instrument in an optional `instrument` field and `importConfig()` restores it; the document `version` stays `1` and a document without the field selects none.

> **Note**
> A stroke drawn with a look that a release before instruments does not know is drawn by that release as a plain round stroke, without the flat ends.

## Default values

```ts
const BRUSH_TOOL_DEFAULT_CONFIG = {
  interpolationSteps: 10,
  simplifyTolerance: 0.5,
  finalizeMaxDeviationPx: 0.25,
  catchUpMs: 90,
  input: {
    forceProfile: null,
    profiles: {
      mouse: BRUSH_LEGACY_INPUT_PROFILE,
      touch: BRUSH_LEGACY_INPUT_PROFILE,
      "pen.applePencil": BRUSH_LEGACY_INPUT_PROFILE,
      "pen.desktop": BRUSH_LEGACY_INPUT_PROFILE,
    },
  },
};
```

# Brush tuning

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/actions/brush-tuning/

## Overview

The [WeaveBrushToolAction](brush-tool.md) has many settings that decide how pen, finger and mouse input becomes a stroke. The SDK publishes them as plain data, so an application can build controls for them, validate values and save configurations without knowing each setting in advance. The SDK itself has no user interface.

Settings come in two kinds:

- **capture** settings belong to an input profile and change which points are saved for **new** strokes.
- **draw** settings belong to a **look**. A look is saved with each stroke, so every user and every export draws that stroke the same way. Strokes saved without a look are drawn exactly as in earlier releases.

Every default below is the value of the **legacy** preset, which reproduces the behaviour of earlier releases. Nothing changes until an application selects another preset.

> **Note**
> Some modes are introduced progressively. A setting whose mode is not implemented yet behaves as the legacy mode.

## Import

```ts
import {
  BRUSH_TUNABLES,
  BRUSH_PROFILE_TUNABLES,
  BRUSH_LOOK_TUNABLES,
  BRUSH_PROFILE_PRESETS,
  BRUSH_LOOK_PRESETS,
  BRUSH_SCENARIOS,
  WeaveBrushPresetRegistry,
  validateBrushTunablePatch,
} from "@inditextech/weave-sdk";
```

## The list of settings

Each entry of `BRUSH_TUNABLES` has this shape:

```ts
type WeaveBrushTunable = {
  key: string; // dotted path of the setting, unique inside its scope
  scope: "profile" | "look";
  path: string[];
  stage: "capture" | "pressure" | "stabilizer" | "finalize" | "touch" | "outline" | "curve" | "width" | "ends" | "detail";
  group: string; // heading a control is shown under
  kind: "capture" | "draw";
  type: "number" | "boolean" | "enum";
  default: number | boolean | string | null; // value of the legacy preset
  min?: number; max?: number; step?: number; integer?: boolean;
  options?: string[];
  nullable?: boolean;
  unit?: "px" | "ms" | "Hz" | "fraction" | "canvas units" | "count";
  help: string;
  advanced?: boolean; // show in an "advanced" section
};
```

A value outside a setting’s range or option list is invalid. `validateBrushTunablePatch(scope, patch)` returns the problems found in a partial profile or look; an empty list means the patch is valid.

### Input profile settings (capture)

These settings live in an input profile, see [Input profiles](brush-tool.md#input-profiles).

| Setting | Values | Default | Unit | Applied | Description |
| --- | --- | --- | --- | --- | --- |
| `capture.source` | legacy \| coalesced | `legacy` |   | capture | legacy keeps one position per event; coalesced keeps every batched pen sample with its own position. |
| `capture.clock` | now \| event | `now` |   | capture | Time base of time-dependent filters: processing time or the time reported by each sample. |
| `capture.minMovePx` | 0 to 3 | `0` | px | capture | Samples closer than this to the last recorded one are skipped. |
| `capture.predicted` | off \| tail | `tail` |   | capture | Draw the browser-predicted tail ahead of the pen to hide latency. |
| `capture.event` | pointermove \| pointerrawupdate | `pointermove` |   | capture | Event that delivers samples. pointerrawupdate lowers latency where supported. (advanced) |
| `capture.shiftLock` | true \| false | `false` |   | capture | Holding Shift locks a mouse stroke to the nearest of eight headings once the pointer is 16 px from where Shift was pressed. Touch and pen strokes are never locked. |
| `pressure.zero` | legacy \| keep \| holdLast | `legacy` |   | capture | How a pen pressure of 0 is treated: legacy replaces it with 0.5, keep records it, holdLast repeats the last non-zero value. |
| `pressure.filter` | legacy \| timeEma \| oneEuro \| none | `legacy` |   | capture | Pressure smoothing: the legacy velocity-adaptive filter, a time-based one, the One Euro filter, or none. |
| `pressure.timeConstantMs` | 1 to 500 | `40` | ms | capture | Time constant of the timeEma filter; larger is smoother and slower. |
| `pressure.oneEuro.minCutoff` | 0.01 to 10 | `1` | Hz | capture | One Euro minimum cutoff: lower removes more jitter at slow speed. (advanced) |
| `pressure.oneEuro.beta` | 0 to 1 | `0.01` |   | capture | One Euro speed coefficient: higher removes more lag at high speed. (advanced) |
| `pressure.floor` | 0 to 0.5 | `0.15` | fraction | capture | Lowest pressure that is recorded; prevents invisible strokes. |
| `pressure.start` | backfill \| average \| none | `backfill` |   | capture | First point: backfill takes the next real sample, average takes the mean of the first movement readings, none keeps the contact reading. |
| `pressure.startSamples` | 1 to 10 (whole) | `3` | count | capture | Number of readings averaged by the average start policy. (advanced) |
| `pressure.end` | backfill \| none | `backfill` |   | capture | Last point: backfill takes the second-to-last pressure, none keeps the lift-off reading. |
| `pressure.synth` | off \| velocity | `off` |   | capture | Where a device that reports no pressure gets it from: off records a constant, velocity derives it from the pointer speed so fast strokes are thinner. A pen keeps its own pressure. |
| `stabilizer.type` | none \| oneEuro \| pulledString \| streamline | `none` |   | capture | Smooths the pen position while drawing. |
| `stabilizer.minCutoff` | 0.1 to 20 | `3` | Hz | capture | One Euro minimum cutoff: lower removes more jitter at slow speed. |
| `stabilizer.beta` | 0 to 1 | `0.01` |   | capture | One Euro speed coefficient: higher removes more lag at high speed. |
| `stabilizer.dCutoff` | 0.1 to 60 | `1` | Hz | capture | One Euro speed filter cutoff: higher lets the smoothing ease off sooner when the pen speeds up, so a fast stroke lags less behind the pen. |
| `stabilizer.radiusPx` | 0 to 40 | `4` | px | capture | Pulled string leash length: the pen must move this far before the line follows. |
| `stabilizer.amount` | 0 to 1 | `0.3` | fraction | capture | Streamline strength: 0 follows the pen exactly, 1 is the strongest smoothing. |
| `stabilizer.zoomAware` | true \| false | `false` |   | capture | Interpret the distances in screen pixels, so the effect on screen is the same at every zoom level. Off: canvas units. |
| `stabilizer.catchUpOnEnd` | true \| false | `true` |   | capture | Complete the stroke at the position where the pen was lifted. |
| `finalize.mode` | dp \| dpPressure \| bezierFit \| none | `dp` |   | capture | How points are reduced when the stroke ends: simplification, simplification keeping pressure detail, curve fitting, or nothing. |
| `finalize.tolerance` | 0 to 20 | `tool-level value` |   | capture | Tolerance of the finishing step. Empty uses the tool-level tolerance. |
| `finalize.toleranceUnit` | canvas \| screen | `canvas` |   | capture | canvas: tolerance in canvas units. screen: in pixels, converted with the zoom when the stroke ends. |
| `finalize.pressureWeight` | 0 to 200 | `20` |   | capture | Distance units per pressure unit when simplification keeps pressure detail. (advanced) |
| `finalize.resampleSpacingPx` | 0.5 to 20 | `2` | px | capture | Spacing of the points a fitted curve is resampled to. (advanced) |
| `finalize.maxDeviationPx` | 0 to 5 | `tool-level value` | px | capture | Largest difference, in screen pixels, between the stroke as drawn and as saved, for a thin line; a broad one may move more. When the finishing step would change the line or its width by more, the stroke is rebuilt from the drawn points until it does not. Empty uses the tool-level `finalizeMaxDeviationPx` (0.25). 0 keeps the result of the finishing step as it is. |
| `touchGuard.waitMs` | 0 to 500 | `0` | ms | capture | Wait before a finger stroke is committed, so a second finger can cancel it. |
| `touchGuard.movePx` | 0 to 40 | `0` | px | capture | Movement that commits the stroke before the wait ends. |
| `touchGuard.cancelOnSecondTouch` | true \| false | `false` |   | capture | Cancel the stroke when a second finger lands during the wait. |
| `touchGuard.ignoreAfterPen` | true \| false | `false` |   | capture | Finger input does not draw once a pen has been used. |

### Look settings (draw)

These settings live in the look saved with each stroke.

| Setting | Values | Default | Unit | Applied | Description |
| --- | --- | --- | --- | --- | --- |
| `outline` | legacy \| round \| freehand | `legacy` |   | draw | Shape of the stroke: legacy ribbon, round (discs and segments, no spikes) or freehand. |
| `curve` | uniform \| centripetal \| none | `uniform` |   | draw | Curve through the points. centripetal does not overshoot when points are unevenly spaced. |
| `pressureInterp` | catmullRom \| linear | `catmullRom` |   | draw | How pressure is interpolated between points. linear never bulges. |
| `zoomAware` | true \| false | `false` |   | draw | Choose spacing and subdivision in screen pixels so smoothness does not depend on zoom. |
| `spacingPx` | 0.5 to 10 | `2` | px | draw | Minimum spacing between control points. (advanced) |
| `edgePx` | 0.25 to 5 | `1` | px | draw | Detail of the curve. The centripetal curve keeps every edge within a tenth of this of the true curve; the uniform curve uses it as the target length of an edge. (advanced) |
| `caps` | separate \| merged | `separate` |   | draw | merged draws the round ends inside the same fill, so translucent colours stay uniform. |
| `ends` | round \| flat | `round` |   | draw | round draws a disc at the start and end; flat cuts them square. A one-point stroke is always a disc. |
| `variance` | 0 to 1 | `0` | fraction | draw | Width variation along the stroke, the same for every viewer; 0 for none. |
| `width.min` | 0 to 1 | `0` | fraction | draw | Width at pressure 0, as a fraction of the stroke width. |
| `width.max` | 0 to 1 | `1` | fraction | draw | Width at pressure 1, as a fraction of the stroke width. |
| `width.gamma` | 0.2 to 3 | `1` |   | draw | Response curve: below 1 reacts faster to light pressure, above 1 needs a firmer press. |
| `width.taperStart` | 0 to 200 | `0` | px | draw | Distance over which the start narrows; 0 for none. |
| `width.taperEnd` | 0 to 200 | `0` | px | draw | Distance over which the end narrows; 0 for none. A stroke shorter than both tapers together shortens them in proportion. |
| `width.easing` | linear \| easeIn \| easeOut \| easeInOut | `easeOut` |   | draw | Shape of the start and end tapers. |
| `width.nibAngle` | -180 to 180 | `0` |   | draw | Angle of the nib in degrees; the stroke is widest when travelling across it. |
| `width.nibContrast` | 0 to 1 | `0` | fraction | draw | How much narrower the stroke is when travelling along the nib; 0 for a round nib. |

## Factory presets

A preset is a set of changes relative to the legacy profile or look. The factory presets are read-only. The values are starting points to be tuned on real hardware.

### Profile `mouse`

| Preset | Id | Description |
| --- | --- | --- |
| Legacy | `legacy` | Behaviour of earlier releases, point for point. |
| Fixed | `fixed` | Keeps every pen sample, uses event time, keeps zero pressure. |
| Stabilized | `stabilized` | Fixed, plus One Euro position smoothing that follows the zoom and a Bézier-fitted finish. |
| Pulled string | `pulledString` | Fixed, plus a pulled-string stabilizer. |

### Profile `touch`

| Preset | Id | Description |
| --- | --- | --- |
| Legacy | `legacy` | Behaviour of earlier releases, point for point. |
| Fixed | `fixed` | Keeps every pen sample, uses event time, keeps zero pressure. |
| Guarded | `guarded` | Fixed, plus a short wait that a second finger can cancel. |
| Smooth | `smooth` | Guarded, plus One Euro position smoothing and a Bézier-fitted finish. |

### Profile `pen.applePencil`

| Preset | Id | Description |
| --- | --- | --- |
| Legacy | `legacy` | Behaviour of earlier releases, point for point. |
| Fixed | `fixed` | Keeps every pen sample, uses event time, keeps zero pressure. |
| Smooth | `smooth` | Fixed, plus One Euro smoothing of pressure and position and a Bézier-fitted finish. |
| Illustrator-like | `illustrator` | Fixed, plus streamline stabilizing and a Bézier-fitted finish in screen pixels. |

### Profile `pen.desktop`

| Preset | Id | Description |
| --- | --- | --- |
| Legacy | `legacy` | Behaviour of earlier releases, point for point. |
| Fixed | `fixed` | Keeps every pen sample, uses event time, keeps zero pressure. |
| Smooth | `smooth` | Fixed, plus One Euro smoothing of pressure and position and a Bézier-fitted finish. |
| Illustrator-like | `illustrator` | Fixed, plus streamline stabilizing and a Bézier-fitted finish in screen pixels. |

### Look

| Preset | Id | Description |
| --- | --- | --- |
| Legacy | `legacy` | No look is stored: strokes are drawn as in earlier releases. |
| Width curve | `widthCurve` | Legacy outline with a minimum width and a pressure curve. |
| Round | `round` | Round outline: no spikes at turns, uniform translucent colour. |
| Freehand | `freehand` | Freehand outline. |
| Illustrator-like | `illustrator` | Round outline with a Size ± Variation style width range. |

## Scenarios

A scenario selects one preset for each profile and one look preset.

| Scenario | `mouse` | `touch` | `pen.applePencil` | `pen.desktop` | Look | Description |
| --- | --- | --- | --- | --- | --- | --- |
| A: legacy | legacy | legacy | legacy | legacy | legacy | Today’s behaviour, identical point for point. |
| B: fixes | fixed | fixed | fixed | fixed | legacy | Every pen sample, event time and zero pressure kept. |
| C: smooth | stabilized | smooth | smooth | smooth | widthCurve | B plus smoothing and a pressure curve. |
| D: round | stabilized | smooth | smooth | smooth | round | C plus the round outline. |
| E: freehand | fixed | fixed | fixed | fixed | freehand | B plus the freehand outline. |
| F: Illustrator-like | stabilized | smooth | illustrator | illustrator | illustrator | Bézier-fitted finish, streamline stabilizing and a Size ± Variation width. |

Applying scenario A leaves every profile on its legacy preset and stores no look, so strokes are recorded and drawn exactly as in earlier releases.

```ts
const brush = weave.getActionHandler<WeaveBrushToolAction>("brushTool");

brush.applyScenario("B");
```

## Custom presets

`WeaveBrushPresetRegistry` holds the factory presets and any custom ones. A factory preset cannot be changed or removed; copy it under a new id and change the copy. Custom presets live in memory: the application decides whether to save them.

```ts
const registry = new WeaveBrushPresetRegistry();

registry.copyProfilePreset("pen.desktop", "smooth", "my-wacom", "My Wacom");
registry.setProfilePreset("pen.desktop", "my-wacom", { pressure: { floor: 0.1 } });

brush.applyScenario(
  { ...BRUSH_SCENARIOS[1], id: "mine", profiles: { ...BRUSH_SCENARIOS[1].profiles, "pen.desktop": "my-wacom" } },
  registry
);
```

## Saving and restoring a configuration

| Method | Description |
| --- | --- |
| `exportConfig()` | The four profiles and the look as a document with a `version`. |
| `exportConfigJson()` | The same document as JSON text. |
| `importConfig(documentOrJson)` | Restores a configuration. A document with an unsupported version or invalid values is rejected as a whole and nothing changes. |
| `getLook()` / `setLook(patch \| null)` | The look saved on new strokes. `null` saves no look. |
| `applyScenario(idOrScenario` | Applies a scenario. Returns `{ applied, errors }`. |

# Proposal

## Why

In `two-click` mode a linear measure always takes the longer of width and height, so measuring the other one between two elements means moving the second point away from them with `Shift`. At zero separation the label and ticks also cover the measured elements. Issue: InditexTech/weavejs#1456.

## What Changes

- The measure tool `direction` also accepts `horizontal` and `vertical`.
- In `linear` `two-click` mode, `Alt` (`Option` on macOS) measures the other axis.
- A linear measure is previewed in full before the second click in `two-click` mode.
- When the separation is under half the label height, the label and ticks are drawn on the outer side and the measure line stays where it is. Existing measures with such a separation look different; saved data does not change.

## Capabilities

### New Capabilities

- `measure-tool/axis-choice`: how the user chooses the axis of a linear measure.
- `measure-node/tight-separation`: how a measure draws when it has little separation.

### Modified Capabilities

None. The earlier measure specs are still in the unarchived change `measure-precision-and-placement`.

## Impact

`actions/measure-tool`, `nodes/measure` (`geometry.ts`, `measure.ts`), measure docs and the 5.18.0 release notes. The `direction` type grows; no existing value changes meaning.

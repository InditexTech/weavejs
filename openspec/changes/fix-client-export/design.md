# Design

## Context

The six client-side methods of `managers/export/export.ts` (`exportNodesAs*`, `exportAreaAs*`) clone the stage, set up the clone and resolve from a `callback` given to Konva. In Konva 10.0.2:

| Konva method | Behaviour |
| --- | --- |
| `toCanvas` | Returns the canvas and ignores `callback`. |
| `toBlob` | Rejects on error, without calling `callback`. |
| `toImage` | Loads the data URL with no error handler. A canvas that cannot be read gives an empty URL, so it never settles. |

The stage is destroyed only inside those callbacks. The unit tests mock `toCanvas` so that it calls the callback, which hides the problem.

For area exports, `setupForExport` adds the background on top of the nodes. The call to `moveToBottom()` was lost in #1096. The background is also placed without the stage position. Node exports are not affected by either: background and clones are shifted together.

See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**

- One way of rendering and converting for the six methods.
- Tests that run against real Konva.

**Non-Goals:**

- Server-side export.
- The effect of `padding` and `pixelRatio` limits on the output size.

## Decisions

### Render synchronously, then convert

```
clone stage -> set up -> toCanvas()  --finally--> destroy stage
                             |
             +---------------+----------------+
             v               v                v
          canvas           blob             image
         return it     canvas.toBlob    toDataURL + img
                        null: reject    onload / onerror
```

Rendering needs the stage and is synchronous; conversion only needs the canvas, which is independent of the stage. A single `try/finally` then releases the stage in every path, including errors while cloning or setting up.

Alternatives:

- Use the return value of `toCanvas` in the two canvas methods only: leaves the other formats able to hang.
- Keep Konva `toImage`/`toBlob` and add `catch`: `toImage` can stay pending itself, so there is nothing to catch.

### Convert with the browser APIs

The image keeps a data URL as `src`, as today, and is created with `Konva.Util.createImageElement()` as Konva does. `toDataURL` is called on the canvas element, so a security error is thrown and rejects instead of becoming an empty URL.

### Position the area background in layer coordinates

The area is in container pixels, so the background goes at `(area - stage.position) / scale` with size `area / scale`, keeps the padding as today, and is moved to the bottom of the main layer.

### Export tools use `try/finally`

`cancelAction` runs whether the export resolves or rejects, and the error still reaches the caller.

## Risks / Trade-offs

- [Callers may now see rejections where they saw a pending promise] → Intended; it is what the signatures promise.
- [Area exports change from blank to showing content] → Intended; noted in the proposal for apps with workarounds.
- [A security error is hard to produce in a test] → Browser tests stub `toDataURL` and `toBlob` to throw it.

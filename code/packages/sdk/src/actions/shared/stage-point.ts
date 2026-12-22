// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type Konva from 'konva';

/**
 * Resolves where an action must place its content for a `position` it was given.
 *
 * `position` is local to its container when the action received an explicit
 * `container` (for example on a stage drop). Otherwise it is a point in stage
 * coordinates, and it is converted to the local coordinates of the container
 * found under that point.
 */
export function resolveActionPoint({
  position,
  mousePoint,
  explicitContainer,
  container,
  mainLayer,
}: {
  position: Konva.Vector2d | undefined;
  mousePoint: Konva.Vector2d;
  explicitContainer: Konva.Node | undefined | null;
  container: Konva.Node | undefined | null;
  mainLayer: Konva.Node | undefined | null;
}): Konva.Vector2d {
  if (!position || explicitContainer || !container || container === mainLayer) {
    return mousePoint;
  }

  return container
    .getAbsoluteTransform(mainLayer ?? undefined)
    .copy()
    .invert()
    .point(position);
}

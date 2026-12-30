// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

export type Box = { x: number; y: number; width: number; height: number };

/** Maps board coordinates to map coordinates: `board * scale + (x, y)`. */
export type MapTransform = { scale: number; x: number; y: number };

export type MapSize = { width: number; height: number };

export const isMapDimension = (value: unknown): value is number =>
  Number.isFinite(value) && (value as number) > 0;

export const unionBoxes = (a: Box, b: Box): Box => {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);

  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
  };
};

// the padding can never take the whole map
const inner = ({ width, height }: MapSize, padding: number) => {
  const margin = Math.max(
    0,
    Math.min(padding, (Math.min(width, height) - 1) / 2)
  );
  return { width: width - 2 * margin, height: height - 2 * margin };
};

export const fitScale = (box: Box, size: MapSize, padding: number): number => {
  const area = inner(size, padding);
  return Math.min(area.width / box.width, area.height / box.height);
};

/** Centers the box in the map, leaving the padding around it. */
export const fitTransform = (
  box: Box,
  size: MapSize,
  padding: number
): MapTransform => {
  const scale = fitScale(box, size, padding);

  return {
    scale,
    x: (size.width - box.width * scale) / 2 - box.x * scale,
    y: (size.height - box.height * scale) / 2 - box.y * scale,
  };
};

export const toMap = (box: Box, transform: MapTransform): Box => ({
  x: box.x * transform.scale + transform.x,
  y: box.y * transform.scale + transform.y,
  width: box.width * transform.scale,
  height: box.height * transform.scale,
});

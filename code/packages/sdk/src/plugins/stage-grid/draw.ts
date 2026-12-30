// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { WEAVE_GRID_DOT_TYPES, WEAVE_GRID_TYPES } from './constants';
import type {
  WeaveStageGridDotType,
  WeaveStageGridStyle,
  WeaveStageGridType,
} from './types';

export type WeaveStageGridDrawState = {
  width: number;
  height: number;
  /** Stage position, the screen point of the origin. */
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  pixelRatio: number;
  type: WeaveStageGridType;
  dotType: WeaveStageGridDotType;
  style: WeaveStageGridStyle;
  /** Distance between grid lines, in board units. */
  spacing: number;
  majorEvery: number;
  /** Opacity of the level at half the spacing, from 0 to 1. */
  fade: number;
};

export type WeaveStageGridTileCache = {
  key?: string;
  tile?: HTMLCanvasElement;
};

const ORIGIN_ARM = 8;
const ORIGIN_WIDTH = 1.5;
const CROSS_WIDTH = 1;
// steps of the fade, so a zoom does not build a new tile on every frame
const FADE_STEPS = 20;

// centers a line on device pixels, so thin lines stay sharp
const snap = (position: number, width: number, pixelRatio: number) => {
  const device = Math.max(1, Math.round(width * pixelRatio));
  return (
    (Math.round(position * pixelRatio - device / 2) + device / 2) / pixelRatio
  );
};

const eachPosition = (
  offset: number,
  step: number,
  size: number,
  callback: (index: number, position: number) => void
) => {
  for (let i = Math.ceil(-offset / step); i * step + offset <= size; i++) {
    callback(i, i * step + offset);
  }
};

const drawLines = (
  context: CanvasRenderingContext2D,
  state: WeaveStageGridDrawState
) => {
  const { width, height, x, y, scaleX, scaleY, pixelRatio, style } = state;
  const parts = state.fade > 0 ? 2 : 1;
  const majorWidth = style.gridStroke * style.gridMajorRatio;

  // drawn in this order, so the origin axes end on top
  const levels = [
    { color: style.gridColor, width: style.gridStroke, alpha: state.fade },
    { color: style.gridColor, width: style.gridStroke, alpha: 1 },
    { color: style.gridMajorColor, width: majorWidth, alpha: 1 },
    { color: style.gridOriginColor, width: majorWidth, alpha: 1 },
  ].map((level) => ({ ...level, path: new Path2D() }));

  const levelOf = (index: number) => {
    if (index === 0) return levels[3];
    if (index % parts !== 0) return levels[0];
    return (index / parts) % state.majorEvery === 0 ? levels[2] : levels[1];
  };

  eachPosition(
    x,
    (state.spacing / parts) * scaleX,
    width,
    (index, position) => {
      const level = levelOf(index);
      const at = snap(position, level.width, pixelRatio);
      level.path.moveTo(at, 0);
      level.path.lineTo(at, height);
    }
  );
  eachPosition(
    y,
    (state.spacing / parts) * scaleY,
    height,
    (index, position) => {
      const level = levelOf(index);
      const at = snap(position, level.width, pixelRatio);
      level.path.moveTo(0, at);
      level.path.lineTo(width, at);
    }
  );

  for (const level of levels) {
    context.globalAlpha = level.alpha;
    context.strokeStyle = level.color;
    context.lineWidth = level.width;
    context.stroke(level.path);
  }
  context.globalAlpha = 1;
};

const drawMark = (
  context: CanvasRenderingContext2D,
  state: WeaveStageGridDrawState,
  x: number,
  y: number,
  color: string,
  ratio: number
) => {
  const { type, dotType, style } = state;

  context.beginPath();

  if (type === WEAVE_GRID_TYPES.CROSSES) {
    const arm = style.gridCrossSize * ratio;
    context.moveTo(x - arm, y);
    context.lineTo(x + arm, y);
    context.moveTo(x, y - arm);
    context.lineTo(x, y + arm);
    context.strokeStyle = color;
    context.lineWidth = CROSS_WIDTH;
    context.stroke();
    return;
  }

  context.fillStyle = color;
  if (dotType === WEAVE_GRID_DOT_TYPES.SQUARE) {
    const size = style.gridDotRectSize * ratio;
    context.rect(x - size / 2, y - size / 2, size, size);
  } else {
    context.arc(x, y, style.gridDotRadius * ratio, 0, Math.PI * 2);
  }
  context.fill();
};

// One cell of the grid. With a finer level it holds four marks, one of the grid
// and three of the finer level.
const getTile = (
  state: WeaveStageGridDrawState,
  cellX: number,
  cellY: number,
  offset: { x: number; y: number },
  cache: WeaveStageGridTileCache
) => {
  const width = Math.max(1, Math.round(cellX * state.pixelRatio));
  const height = Math.max(1, Math.round(cellY * state.pixelRatio));
  const fade = Math.round(state.fade * FADE_STEPS) / FADE_STEPS;
  const key = JSON.stringify([
    state.type,
    state.dotType,
    state.style,
    width,
    height,
    fade,
  ]);

  if (cache.tile && cache.key === key) return cache.tile;

  const tile = document.createElement('canvas');
  tile.width = width;
  tile.height = height;

  const context = tile.getContext('2d')!;
  context.scale(width / cellX, height / cellY);

  const color = state.style.gridColor;
  drawMark(context, state, offset.x, offset.y, color, 1);

  if (state.fade > 0) {
    context.globalAlpha = fade;
    const right = offset.x + cellX / 2;
    const bottom = offset.y + cellY / 2;
    drawMark(context, state, right, offset.y, color, 1);
    drawMark(context, state, offset.x, bottom, color, 1);
    drawMark(context, state, right, bottom, color, 1);
  }

  cache.key = key;
  cache.tile = tile;

  return tile;
};

const drawPoints = (
  context: CanvasRenderingContext2D,
  state: WeaveStageGridDrawState,
  cache: WeaveStageGridTileCache
) => {
  const { width, height, x, y, scaleX, scaleY, style } = state;
  const cellX = state.spacing * scaleX;
  const cellY = state.spacing * scaleY;
  // where the mark of the grid sits in the cell, away from its edges
  const parts = state.fade > 0 ? 4 : 2;
  // the arms of a cross are thin lines, kept sharp like the grid lines
  const sharp = (position: number) =>
    state.type === WEAVE_GRID_TYPES.CROSSES
      ? snap(position, CROSS_WIDTH, state.pixelRatio)
      : position;
  const offset = { x: sharp(cellX / parts), y: sharp(cellY / parts) };

  const tile = getTile(state, cellX, cellY, offset, cache);
  const pattern = context.createPattern(tile, 'repeat');

  if (pattern) {
    pattern.setTransform(
      new DOMMatrix()
        .translate((sharp(x) - offset.x) % cellX, (sharp(y) - offset.y) % cellY)
        .scale(cellX / tile.width, cellY / tile.height)
    );
    context.fillStyle = pattern;
    context.fillRect(0, 0, width, height);
  }

  eachPosition(x, cellX * state.majorEvery, width, (column, atX) => {
    eachPosition(y, cellY * state.majorEvery, height, (row, atY) => {
      if (column === 0 && row === 0) return;
      drawMark(
        context,
        state,
        sharp(atX),
        sharp(atY),
        style.gridMajorColor,
        style.gridMajorRatio
      );
    });
  });

  context.beginPath();
  context.moveTo(x - ORIGIN_ARM, y);
  context.lineTo(x + ORIGIN_ARM, y);
  context.moveTo(x, y - ORIGIN_ARM);
  context.lineTo(x, y + ORIGIN_ARM);
  context.strokeStyle = style.gridOriginColor;
  context.lineWidth = ORIGIN_WIDTH;
  context.stroke();
};

/** Draws the visible part of the grid, in screen coordinates. */
export const drawGrid = (
  context: CanvasRenderingContext2D,
  state: WeaveStageGridDrawState,
  cache: WeaveStageGridTileCache
) => {
  if (
    !(state.width > 0 && state.height > 0) ||
    !(state.spacing * state.scaleX > 0 && state.spacing * state.scaleY > 0)
  ) {
    return;
  }

  context.save();
  // screen space: the stage transform does not apply to the grid
  context.setTransform(state.pixelRatio, 0, 0, state.pixelRatio, 0, 0);
  if (state.type === WEAVE_GRID_TYPES.LINES) {
    drawLines(context, state);
  } else {
    drawPoints(context, state, cache);
  }
  context.restore();
};

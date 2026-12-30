// SPDX-FileCopyrightText: 2026 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { getTicks } from './ticks';
import type {
  WeaveStageRulersAxis,
  WeaveStageRulersFormatLabel,
  WeaveStageRulersLabelStyle,
  WeaveStageRulersStyle,
} from './types';

export type WeaveStageRulersDrawState = {
  /** Stage size. */
  width: number;
  height: number;
  /** Stage position and zoom. */
  view: { x: number; y: number; scale: number };
  /** CSS scale of the stage in upscale mode, 1 otherwise. */
  upscale: number;
  style: WeaveStageRulersStyle;
  formatLabel: WeaveStageRulersFormatLabel;
  /** Extent of the selection in canvas coordinates. */
  selection: { x: number; y: number; width: number; height: number } | null;
  /** Pointer position in stage coordinates. */
  pointer: { x: number; y: number } | null;
  /** Marks of the guides, at canvas coordinates. */
  pins?: WeaveStageRulersPin[];
  /** Guide being placed: replaces the pointer value of its ruler. */
  tag?: WeaveStageRulersTag | null;
  /** Shows that dropping here deletes the guide being dragged. */
  deleteCue?: boolean;
};

export type WeaveStageRulersPin = {
  axis: WeaveStageRulersAxis;
  value: number;
  color: string;
  opacity: number;
  /** Something is snapped to the guide. */
  lit?: boolean;
};

export type WeaveStageRulersTag = {
  axis: WeaveStageRulersAxis;
  /** Canvas coordinate of the guide. */
  value: number;
  text: string;
  style: WeaveStageRulersLabelStyle & { fontFamily: string };
};

const PILL_GAP = 2;

const drawAxis = (
  context: CanvasRenderingContext2D,
  axis: WeaveStageRulersAxis,
  state: WeaveStageRulersDrawState
) => {
  const { view, upscale, style, formatLabel, selection, pointer } = state;
  const horizontal = axis === 'x';
  const px = (value: number) => value / upscale;

  const size = px(style.strip.size);
  const top = px(style.inset.top);
  const left = px(style.inset.left);
  const across = horizontal ? top : left;
  const start = (horizontal ? left : top) + size;
  const end = horizontal ? state.width : state.height;
  const offset = horizontal ? view.x : view.y;
  const toScreen = (value: number) => offset + value * view.scale;
  const toValue = (screen: number) => (screen - offset) / view.scale;
  const font = (fontSize: number, family = style.labels.fontFamily) =>
    `${style.labels.fontStyle} ${px(fontSize)}px ${family}`;

  // Positions are given along the ruler and across it, from its outer edge.
  const fill = (
    along: number,
    fromEdge: number,
    length: number,
    thickness: number,
    color: string
  ) => {
    context.fillStyle = color;
    if (horizontal) {
      context.fillRect(along, across + fromEdge, length, thickness);
    } else {
      context.fillRect(across + fromEdge, along, thickness, length);
    }
  };

  // Runs `paint` with x along the text and y from the outer edge, for a text
  // that covers `length` of the ruler from `along`. The left ruler reads upwards.
  const withText = (along: number, length: number, paint: () => void) => {
    context.save();
    if (horizontal) {
      context.translate(along, across);
    } else {
      context.translate(across, along + length);
      context.rotate(-Math.PI / 2);
    }
    paint();
    context.restore();
  };

  const pill = (
    text: string,
    labelStyle: WeaveStageRulersLabelStyle & { fontFamily?: string },
    place: (width: number) => number
  ) => {
    context.font = font(labelStyle.fontSize, labelStyle.fontFamily);
    const padding = px(labelStyle.padding);
    const width = context.measureText(text).width + padding * 2;
    const height = px(labelStyle.fontSize) + padding * 2;
    const inner = Math.max(0, (size - height) / 2);

    withText(place(width), width, () => {
      context.fillStyle = labelStyle.background;
      context.beginPath();
      if (context.roundRect) {
        context.roundRect(0, inner, width, height, px(labelStyle.radius));
        context.fill();
      } else {
        context.fillRect(0, inner, width, height);
      }
      context.fillStyle = labelStyle.color;
      context.fillText(text, padding, inner + padding);
    });
  };

  const width = px(style.ticks.width);

  const label = (value: number) => formatLabel(Math.round(value), axis);

  const drawPins = (lit: boolean) => {
    const pinSize = px(style.pins.size);
    for (const pin of state.pins ?? []) {
      if (pin.axis !== axis || !!pin.lit !== lit) continue;
      context.globalAlpha = pin.opacity;
      if (lit) {
        fill(toScreen(pin.value) - px(1), 0, px(2), size, pin.color);
      }
      fill(
        toScreen(pin.value) - pinSize / 2,
        size - pinSize,
        pinSize,
        pinSize,
        pin.color
      );
    }
    context.globalAlpha = 1;
  };

  const drawPointer = () => {
    const tag = state.tag?.axis === axis ? state.tag : null;
    if (tag) {
      const along = toScreen(tag.value);
      pill(tag.text, tag.style, () => along + PILL_GAP);
      return;
    }
    if (!pointer) return;
    const along = horizontal ? pointer.x : pointer.y;
    fill(along, 0, width, size, style.hover.tickColor);
    pill(label(toValue(along)), style.hover.label, () => along + PILL_GAP);
  };

  const drawTicks = () => {
    const spacing = px(style.labels.minSpacing);
    // starts one step early so the label of a tick just out of view still shows
    const { step, major, minor } = getTicks({
      from: toValue(start - spacing * 2),
      to: toValue(end),
      scale: view.scale,
      minSpacing: spacing,
    });

    if (step) {
      for (const value of minor) {
        const length = px(style.ticks.minorLength);
        fill(toScreen(value), size - length, width, length, style.ticks.color);
      }

      context.font = font(style.labels.fontSize);
      for (const value of major) {
        const along = toScreen(value);
        const length = px(style.ticks.majorLength);
        fill(
          along,
          size - length,
          width,
          length,
          value === 0 ? style.ticks.origin.color : style.ticks.color
        );

        const text = formatLabel(value, axis);
        const textWidth = context.measureText(text).width;
        const labelOffset = px(style.labels.offset);
        withText(along + labelOffset, textWidth, () => {
          context.fillStyle = style.labels.color;
          context.fillText(text, 0, labelOffset);
        });
      }
    }
  };

  context.save();

  context.globalAlpha = style.strip.opacity;
  fill(start, 0, end - start, size, style.strip.background);
  context.globalAlpha = 1;

  context.beginPath();
  if (horizontal) {
    context.rect(start, across, end - start, size);
  } else {
    context.rect(across, start, size, end - start);
  }
  context.clip();
  context.textBaseline = 'top';

  const band = selection && {
    from: horizontal ? selection.x : selection.y,
    to: horizontal
      ? selection.x + selection.width
      : selection.y + selection.height,
  };

  if (band) {
    const from = toScreen(band.from);
    fill(from, 0, toScreen(band.to) - from, size, style.selection.background);
  }

  drawTicks();

  if (band) {
    const from = toScreen(band.from);
    const to = toScreen(band.to);
    fill(from, 0, width, size, style.selection.edgeColor);
    fill(to, 0, width, size, style.selection.edgeColor);
    pill(label(band.from), style.selection.label, (w) => from - PILL_GAP - w);
    pill(label(band.to), style.selection.label, () => to + PILL_GAP);
  }

  drawPins(false);
  drawPointer();
  // last, so nothing covers it
  drawPins(true);

  if (state.deleteCue) {
    fill(start, 0, end - start, size, style.deleteCue.background);
    fill(start, size - px(2), end - start, px(2), style.deleteCue.color);
  }

  context.restore();

  const border = px(style.strip.borderWidth);
  if (border > 0) {
    fill(start, size - border, end - start, border, style.strip.borderColor);
  }
};

/**
 * Paints both rulers. The context must be in stage pixels, with no stage
 * transform applied.
 */
export const drawRulers = (
  context: CanvasRenderingContext2D,
  state: WeaveStageRulersDrawState
) => {
  const { style, upscale } = state;

  drawAxis(context, 'x', state);
  drawAxis(context, 'y', state);

  const size = style.strip.size / upscale;
  const top = style.inset.top / upscale;
  const left = style.inset.left / upscale;
  const border = style.strip.borderWidth / upscale;

  context.fillStyle = style.corner.background;
  context.fillRect(left, top, size, size);

  if (border > 0) {
    context.fillStyle = style.corner.borderColor;
    context.fillRect(left + size - border, top, border, size);
    context.fillRect(left, top + size - border, size, border);
  }
};

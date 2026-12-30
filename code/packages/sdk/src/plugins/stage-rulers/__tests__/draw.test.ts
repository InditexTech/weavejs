// SPDX-FileCopyrightText: 2026 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { describe, it, expect } from 'vitest';
import { WEAVE_STAGE_RULERS_DEFAULT_STYLE as DEFAULTS } from '../constants';
import { drawRulers, type WeaveStageRulersDrawState } from '../draw';
import { mergeRulersStyle } from '../style';
import { createFakeContext } from './fake-context';

const paint = (state: Partial<WeaveStageRulersDrawState> = {}) => {
  const fake = createFakeContext();
  drawRulers(fake.context as unknown as CanvasRenderingContext2D, {
    width: 800,
    height: 600,
    view: { x: 0, y: 0, scale: 1 },
    upscale: 1,
    style: DEFAULTS,
    formatLabel: (value) => `${value}`,
    selection: null,
    pointer: null,
    ...state,
  });

  const onTop = fake.texts.filter((t) => t.y < 20);
  const onLeft = fake.texts.filter((t) => t.x < 20);
  const colored = (color: string) =>
    fake.rects.filter((r) => r.color === color);

  return { ...fake, onTop, onLeft, colored };
};

describe('drawRulers() scale', () => {
  it('places each label at its canvas coordinate on both rulers', () => {
    const { onTop, onLeft } = paint({ view: { x: 100, y: 50, scale: 2 } });

    expect(onTop.find((t) => t.text === '100')?.x).toBe(303);
    // reads upwards, so it is anchored at the far end of its 18 px
    expect(onLeft.find((t) => t.text === '100')?.y).toBe(271);
  });

  it('draws the strips and the corner inside the inset', () => {
    const style = mergeRulersStyle(DEFAULTS, {
      inset: { top: 40, left: 10 },
      strip: { background: '#111111' },
      corner: { background: '#222222' },
    });

    const { colored } = paint({ style });

    expect(colored('#111111')).toEqual([
      { x: 30, y: 40, width: 770, height: 20, color: '#111111' },
      { x: 10, y: 60, width: 20, height: 540, color: '#111111' },
    ]);
    expect(colored('#222222')).toEqual([
      { x: 10, y: 40, width: 20, height: 20, color: '#222222' },
    ]);
  });

  it('keeps its size on screen when the stage is upscaled with CSS', () => {
    const style = mergeRulersStyle(DEFAULTS, {
      inset: { top: 40 },
      corner: { background: '#222222' },
    });

    const { colored, context } = paint({ style, upscale: 2 });

    expect(colored('#222222')[0]).toMatchObject({ y: 20, width: 10 });
    expect(context.font).toContain('5px');
  });

  it('marks the origin with its own colour', () => {
    const { colored } = paint({ view: { x: 100, y: 50, scale: 1 } });

    expect(colored(DEFAULTS.ticks.origin.color).map((r) => [r.x, r.y])).toEqual(
      [
        [100, 12],
        [12, 50],
      ]
    );
  });
});

describe('drawRulers() selection', () => {
  const selection = { x: 10.4, y: 20, width: 100, height: 50 };

  it('shows a band and both edge values on each ruler', () => {
    const { colored, onTop, onLeft } = paint({
      selection,
      view: { x: 100, y: 100, scale: 1 },
    });

    expect(colored(DEFAULTS.selection.background)).toMatchObject([
      { x: 110.4, width: 100 },
      { y: 120, height: 50 },
    ]);
    const edges = (texts: typeof onTop) =>
      texts
        .filter((t) => t.color === DEFAULTS.selection.label.color)
        .map((t) => t.text);
    expect(edges(onTop)).toEqual(['10', '110']);
    expect(edges(onLeft)).toEqual(['20', '70']);
  });

  it('shows no band without a selection', () => {
    expect(paint().colored(DEFAULTS.selection.background)).toEqual([]);
  });
});

describe('drawRulers() pointer and labels', () => {
  it('shows the canvas coordinate under the pointer', () => {
    const { texts } = paint({
      pointer: { x: 301, y: 121 },
      view: { x: 100, y: 20, scale: 2 },
    });

    const values = texts
      .filter((t) => t.color === DEFAULTS.hover.label.color)
      .map((t) => t.text);
    expect(values).toEqual(['101', '51']);
  });

  it('uses formatLabel for every value, with its axis', () => {
    const { texts } = paint({
      selection: { x: 10, y: 10, width: 10, height: 10 },
      pointer: { x: 300, y: 300 },
      formatLabel: (value, axis) => `${axis}${value}`,
    });

    expect(texts.every((t) => /^[xy]-?\d/.test(t.text))).toBe(true);
    expect(texts.some((t) => t.text === 'x300')).toBe(true);
    expect(texts.some((t) => t.text === 'y300')).toBe(true);
  });
});

describe('drawRulers() guides', () => {
  it('adds a line across the ruler to a lit mark', () => {
    const { colored } = paint({
      view: { x: 100, y: 0, scale: 2 },
      pins: [{ axis: 'x', value: 50, color: '#111111', opacity: 1, lit: true }],
    });

    expect(colored('#111111')).toEqual([
      expect.objectContaining({ x: 199, y: 0, width: 2, height: 20 }),
      expect.objectContaining({ x: 197, y: 14, width: 6, height: 6 }),
    ]);
  });

  it('marks each guide on the ruler it crosses', () => {
    const { colored } = paint({
      view: { x: 100, y: 0, scale: 2 },
      pins: [
        { axis: 'x', value: 50, color: '#111111', opacity: 1 },
        { axis: 'y', value: 150, color: '#222222', opacity: 1 },
      ],
    });

    expect(colored('#111111')).toEqual([
      expect.objectContaining({ x: 197, y: 14, width: 6, height: 6 }),
    ]);
    expect(colored('#222222')).toEqual([
      expect.objectContaining({ x: 14, y: 297, width: 6, height: 6 }),
    ]);
  });

  it('shows the tag of the guide being placed instead of the pointer value', () => {
    const { onTop, onLeft } = paint({
      pointer: { x: 412, y: 300 },
      tag: {
        axis: 'x',
        value: 412,
        text: '412 (frame 112)',
        style: { ...DEFAULTS.hover.label, fontFamily: 'Arial' },
      },
    });

    expect(onTop.map((t) => t.text)).toContain('412 (frame 112)');
    expect(onTop.map((t) => t.text)).not.toContain('412');
    expect(onLeft.map((t) => t.text)).toContain('300');
  });

  it('tints both rulers while a drop deletes the guide', () => {
    const cue = DEFAULTS.deleteCue.background;

    expect(paint().colored(cue)).toHaveLength(0);
    expect(paint({ deleteCue: true }).colored(cue)).toHaveLength(2);
  });
});

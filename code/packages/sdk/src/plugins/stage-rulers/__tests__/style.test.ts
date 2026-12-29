// SPDX-FileCopyrightText: 2026 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { describe, it, expect, vi } from 'vitest';
import { WEAVE_STAGE_RULERS_DEFAULT_STYLE as DEFAULTS } from '../constants';
import { mergeRulersStyle, resolveRulersStyle } from '../style';

// Behaves like a 2D context: an invalid fillStyle assignment is ignored.
const fakeContext = () => {
  let value = '#000000';
  return {
    get fillStyle() {
      return value;
    },
    set fillStyle(next: string) {
      if (/^(#|rgb)/.test(next)) value = next;
    },
  };
};

describe('mergeRulersStyle()', () => {
  it('changes only the given values', () => {
    const style = mergeRulersStyle(DEFAULTS, { strip: { size: 32 } });

    expect(style.strip.size).toBe(32);
    expect(style.strip.background).toBe(DEFAULTS.strip.background);
    expect(style.labels).toEqual(DEFAULTS.labels);
  });

  it('does not change the style it merges into', () => {
    const before = structuredClone(DEFAULTS);
    mergeRulersStyle(DEFAULTS, { ticks: { origin: { color: '#000000' } } });

    expect(DEFAULTS).toEqual(before);
  });
});

describe('resolveRulersStyle()', () => {
  it('uses the default for an invalid colour and reports it', () => {
    const onInvalid = vi.fn();
    const style = mergeRulersStyle(DEFAULTS, {
      labels: { color: 'var(--x)' },
      selection: { label: { background: 'nope' } },
      strip: { background: '#1e1e1e' },
    });

    const resolved = resolveRulersStyle(style, fakeContext(), onInvalid);

    expect(resolved.labels.color).toBe(DEFAULTS.labels.color);
    expect(resolved.selection.label.background).toBe(
      DEFAULTS.selection.label.background
    );
    expect(resolved.strip.background).toBe('#1e1e1e');
    expect(onInvalid.mock.calls.map(([path]) => path)).toEqual([
      'labels.color',
      'selection.label.background',
    ]);
    expect(style.labels.color).toBe('var(--x)');
  });

  it('keeps every colour when there is no context to check them', () => {
    const style = mergeRulersStyle(DEFAULTS, { labels: { color: 'var(--x)' } });

    expect(resolveRulersStyle(style, null).labels.color).toBe('var(--x)');
  });
});

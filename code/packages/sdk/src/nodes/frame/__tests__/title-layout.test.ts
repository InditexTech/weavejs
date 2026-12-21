// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { describe, it, expect } from 'vitest';
import {
  getFrameTitleDisplayText,
  getFrameTitleLayout,
  getFrameTitleScale,
} from '../title-layout';

const base = {
  baseFontSize: 20,
  titleMargin: 20,
  baseTextWidth: 100,
  baseTextHeight: 20,
};

describe('getFrameTitleScale', () => {
  it('T.1 legacy ignores the zoom', () => {
    expect(getFrameTitleScale('legacy', 0.25)).toBe(1);
    expect(getFrameTitleScale('legacy', 2)).toBe(1);
  });

  it('T.2 screen is the inverse of the zoom', () => {
    expect(getFrameTitleScale('screen', 0.5)).toBe(2);
    expect(getFrameTitleScale('screen', 4)).toBe(0.25);
  });

  it('T.3 screen falls back to 1 for a zero zoom', () => {
    expect(getFrameTitleScale('screen', 0)).toBe(1);
  });
});

describe('getFrameTitleLayout', () => {
  it('T.4 legacy: base values at any zoom', () => {
    expect(getFrameTitleLayout({ ...base, sizing: 'legacy', zoom: 0.25 })).toEqual({
      fontSize: 20,
      stripHeight: 60,
      textWidth: 100,
    });
  });

  it('T.5 screen: base values at 100% zoom', () => {
    expect(getFrameTitleLayout({ ...base, sizing: 'screen', zoom: 1 })).toEqual({
      fontSize: 20,
      stripHeight: 60,
      textWidth: 100,
    });
  });

  it('T.6 screen: everything doubles at 50% zoom', () => {
    expect(getFrameTitleLayout({ ...base, sizing: 'screen', zoom: 0.5 })).toEqual({
      fontSize: 40,
      stripHeight: 120,
      textWidth: 200,
    });
  });
});

describe('getFrameTitleDisplayText', () => {
  it('T.7 shows line breaks as spaces', () => {
    expect(getFrameTitleDisplayText('a\nb')).toBe('a b');
    expect(getFrameTitleDisplayText('a \r\n\n b')).toBe('a b');
  });

  it('T.8 keeps other text and handles undefined', () => {
    expect(getFrameTitleDisplayText('Frame 1')).toBe('Frame 1');
    expect(getFrameTitleDisplayText(undefined)).toBe('');
  });
});

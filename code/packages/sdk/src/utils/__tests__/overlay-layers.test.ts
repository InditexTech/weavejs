// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import Konva from 'konva';
import { describe, expect, it } from 'vitest';
import { getOverlays } from '../overlay-layers';

describe('getOverlays', () => {
  it('returns the overlay layers and the overlay items of other layers', () => {
    const stage = new Konva.Stage({
      container: document.createElement('div'),
      width: 10,
      height: 10,
    });
    const overlay = new Konva.Layer({ weaveOverlayLayer: true });
    const layer = new Konva.Layer();
    const item = new Konva.Line({ weaveOverlayLayer: true, points: [] });
    layer.add(item, new Konva.Line({ points: [] }));
    stage.add(layer, overlay);

    expect(getOverlays(stage)).toEqual([item, overlay]);
  });
});

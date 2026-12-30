// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import 'vitest-canvas-mock';
import { describe, expect, it, vi } from 'vitest';
import { setupArrange } from '@/managers/__tests__/arrange.test-helpers';

vi.mock('@/weave', () => ({ Weave: class MockWeave {} }));

describe('an image whose resize is undone', () => {
  it('takes the size of the node as its uncropped size', () => {
    const t = setupArrange();
    t.add.image('i', { width: 200, height: 120 });
    const node = t.node('i');
    node.setAttr('uncroppedImage', { width: 100, height: 60 });

    t.handlers.get('image')!.onUpdate(node as never, {
      ...node.getAttrs(),
      width: 200,
      height: 120,
      uncroppedImage: undefined,
    } as never);

    expect(node.getAttr('uncroppedImage')).toEqual({ width: 200, height: 120 });
  });
});

// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { runChecks } from './checks.mjs'

const source = `
  const node = new WeaveStickyNoteNode({ config: { label: { engine: 'native' } } });
  const tool = new WeavePolygonToolAction('hexagon');
  weave.triggerAction('stickyNoteTool');
  weave.flipImage(group, { axis: 'horizontal' });
  await setupCanvasBackend();
`
const result = (check) => runChecks(source, [{ ...check, describe: 'x' }])[0].ok

describe('runChecks', () => {
  it('finds `new` expressions, with and without a nested property', () => {
    assert.equal(result({ kind: 'new', name: 'WeaveStickyNoteNode' }), true)
    assert.equal(result({ kind: 'new', name: 'WeaveStickyNoteNode', property: ['engine', 'native'] }), true)
    assert.equal(result({ kind: 'new', name: 'WeaveStickyNoteNode', property: ['engine', 'legacy'] }), false)
    assert.equal(result({ kind: 'new', name: 'WeaveMissingNode' }), false)
  })
  it('checks the first argument of a constructor or a call', () => {
    assert.equal(result({ kind: 'new', name: 'WeavePolygonToolAction', arg0: 'hexagon' }), true)
    assert.equal(result({ kind: 'call', name: 'triggerAction', arg0: 'stickyNoteTool' }), true)
    assert.equal(result({ kind: 'call', name: 'triggerAction', arg0: 'other' }), false)
  })
  it('matches method calls and plain function calls', () => {
    assert.equal(result({ kind: 'call', name: 'flipImage', property: ['axis', 'horizontal'] }), true)
    assert.equal(result({ kind: 'call', name: 'setupCanvasBackend' }), true)
  })
})

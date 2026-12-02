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

describe('runChecks (class, absent-new, hasProperty)', () => {
  const code = `
    export class WeaveBadgeNode extends WeaveNode { onRender() { return 1 } onUpdate() {} }
    new WeaveWebsocketsServer({ performUpgrade: async () => true, persistRoom: async () => {}, fetchRoom: async () => null });
  `
  const ok = (check) => runChecks(code, [{ ...check, describe: 'x' }])[0].ok

  it('matches a class by its parent and methods', () => {
    assert.equal(ok({ kind: 'class', extends: 'WeaveNode', methods: ['onRender', 'onUpdate'] }), true)
    assert.equal(ok({ kind: 'class', extends: 'WeaveNode', methods: ['onRender', 'missing'] }), false)
    assert.equal(ok({ kind: 'class', extends: 'WeaveAction' }), false)
  })
  it('detects that an API is gone', () => {
    assert.equal(ok({ kind: 'absent-new', name: 'WeaveRegularPolygonNode' }), true)
    assert.equal(ok({ kind: 'absent-new', name: 'WeaveWebsocketsServer' }), false)
  })
  it('matches a property by key only', () => {
    assert.equal(ok({ kind: 'new', name: 'WeaveWebsocketsServer', hasProperty: 'persistRoom' }), true)
    assert.equal(ok({ kind: 'new', name: 'WeaveWebsocketsServer', hasProperty: 'horizontalSyncHandlerConfig' }), false)
  })
})

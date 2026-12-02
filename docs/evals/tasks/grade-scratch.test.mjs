// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { checkApp } from './grade-scratch.mjs'

const manifest = { dependencies: { '@inditextech/weave-sdk': '5.12.0', '@inditextech/weave-types': '5.12.0', konva: '10.0.2', yjs: '13.6.27', react: '18.3.1' } }
const code = `
  import { WeaveStoreStandalone } from '@inditextech/weave-store-standalone/client'
  new WeaveRectangleToolAction(); new WeaveTextToolAction(); new WeaveStageZoomPlugin(); new WeaveStagePanningPlugin(); new WeaveNodesSelectionPlugin()
  const x = <WeaveProvider renderer={r} store={s} />
`

describe('checkApp', () => {
  it('accepts an app with the pins and the registration', () => {
    assert.deepEqual(checkApp(manifest, code), [])
  })
  it('reports a wrong pin, mixed Weave.js versions and a missing tool', () => {
    const bad = { dependencies: { ...manifest.dependencies, konva: '10.0.3', '@inditextech/weave-types': '5.11.0', react: '19.0.0' } }
    const failures = checkApp(bad, code.replace('WeaveTextToolAction', 'X'))
    assert.equal(failures.length, 4)
  })
  it('reports both text nodes and StrictMode but not a comment about it', () => {
    assert.deepEqual(checkApp(manifest, `${code} // No React.StrictMode here`), [])
    assert.equal(checkApp(manifest, `${code} new WeaveTextNode(); new WeaveTextV2Node(); <React.StrictMode>`).length, 2)
  })
})

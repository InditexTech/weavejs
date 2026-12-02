// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { findChrome } from './run-check.mjs'

describe('findChrome', () => {
  it('prefers EVAL_CHROME', () => {
    assert.equal(findChrome({ EVAL_CHROME: '/x/chrome' }, () => false), '/x/chrome')
  })
  it('finds a usual install path and returns undefined when there is none', () => {
    assert.equal(findChrome({}, (path) => path === '/usr/bin/chromium'), '/usr/bin/chromium')
    assert.equal(findChrome({}, () => false), undefined)
  })
})

// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { serveSite } from './server.mjs'
import { lstatSync, mkdirSync, writeFileSync } from 'node:fs'
import { createWorkspace, restoreNodeModules } from './workspace.mjs'

describe('createWorkspace', () => {
  it('starts an empty task from a clean git repository', () => {
    const dir = createWorkspace('empty', { workspace: 'empty' })
    assert.deepEqual(readdirSync(dir), ['.git'])
  })

  it('writes the fixture files of a task on top of the skeleton', () => {
    const dir = createWorkspace('files', { files: { 'src/solution.ts': 'export const a = 1;\n' } })
    assert.equal(readFileSync(join(dir, 'src/solution.ts'), 'utf8'), 'export const a = 1;\n')
    assert.ok(existsSync(join(dir, 'src/base.ts')))
  })
})

describe('serveSite', () => {
  it('rewrites text with the given replacements', async () => {
    const dir = createWorkspace('site', { workspace: 'empty' })
    const { writeFileSync, mkdirSync } = await import('node:fs')
    mkdirSync(join(dir, 'x'))
    writeFileSync(join(dir, 'x/page.md'), 'install @pkg@next and "next"')
    const server = await serveSite(dir, 'http://localhost:5000', [['"next"', '"5.12.0"'], ['@next', '@5.12.0']])
    try {
      const body = await (await fetch(`${server.url}/x/page.md`)).text()
      assert.equal(body, 'install @pkg@5.12.0 and "5.12.0"')
    } finally {
      server.close()
    }
  })
})

describe('restoreNodeModules', () => {
  it('puts the shared node_modules back when an agent installed its own', () => {
    const dir = createWorkspace('restore', { files: {} })
    // simulate `npm install`: the symlink is replaced by a real directory
    unlinkSync(join(dir, 'node_modules'))
    mkdirSync(join(dir, 'node_modules'))
    writeFileSync(join(dir, 'node_modules', 'canvas'), 'x')
    assert.equal(restoreNodeModules(dir), true)
    assert.ok(lstatSync(join(dir, 'node_modules')).isSymbolicLink())
    assert.ok(existsSync(join(dir, 'node_modules.agent', 'canvas')))
  })
  it('leaves an untouched workspace alone', () => {
    const dir = createWorkspace('untouched', {})
    assert.equal(restoreNodeModules(dir), false)
  })
})

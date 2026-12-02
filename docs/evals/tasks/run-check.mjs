// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Run check of the from-scratch Quickstart task: serves the built app, opens it in a headless
// browser, picks the Rectangle tool, drags on the canvas and checks the canvas pixels changed.
// It needs a Chrome or Chromium: set EVAL_CHROME to its executable when it is not in a usual place.

import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createServer } from 'node:net'
import { chromium } from 'playwright-core'

const CHROME_PATHS = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
]

export function findChrome(env = process.env, exists = existsSync) {
  const found = env.EVAL_CHROME ? [env.EVAL_CHROME] : CHROME_PATHS.filter((path) => exists(path))
  return found[0]
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      server.close(() => resolve(port))
    })
    server.on('error', reject)
  })
}

async function waitFor(url, attempts = 60) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      if ((await fetch(url)).ok) return true
    } catch {
      // not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  return false
}

/** Serves `dist` of the app with `vite preview`, runs `fn(url)` and always stops the server. */
async function withPreview(appDir, fn) {
  const port = await freePort()
  const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: appDir, stdio: 'ignore' })
  const url = `http://127.0.0.1:${port}/`
  try {
    if (!(await waitFor(url))) return { pass: false, reason: 'the built app did not start with vite preview' }
    return await fn(url)
  } finally {
    server.kill('SIGTERM')
  }
}

/** Opens the app, draws one rectangle and reports whether the canvas changed. */
export async function checkRectangle(appDir, chromePath = findChrome()) {
  if (!chromePath) throw new Error('No Chrome found for the run check. Set EVAL_CHROME to a Chrome or Chromium executable.')
  return await withPreview(appDir, async (url) => {
    const browser = await chromium.launch({ executablePath: chromePath, headless: true })
    try {
      const page = await browser.newPage({ viewport: { width: 1200, height: 800 } })
      const errors = []
      page.on('pageerror', (error) => errors.push(error.message))
      await page.goto(url)
      const canvas = page.locator('canvas').first()
      await canvas.waitFor({ timeout: 20_000 })
      const tool = page.getByRole('button', { name: /rect/i }).first()
      await tool.waitFor({ timeout: 20_000 })
      const box = await canvas.boundingBox()
      const clip = { x: box.x + 100, y: box.y + 100, width: 400, height: 300 }
      const before = await page.screenshot({ clip })
      await tool.click()
      await page.mouse.move(clip.x + 80, clip.y + 60)
      await page.mouse.down()
      await page.mouse.move(clip.x + 260, clip.y + 200, { steps: 10 })
      await page.mouse.up()
      await page.waitForTimeout(800)
      const after = await page.screenshot({ clip })
      if (Buffer.compare(before, after) === 0) return { pass: false, reason: 'dragging with the Rectangle tool did not change the canvas', errors }
      if (errors.length) return { pass: false, reason: `the page raised an error: ${errors[0]}`, errors }
      return { pass: true }
    } catch (error) {
      return { pass: false, reason: `run check failed: ${error.message.split('\n')[0]}` }
    } finally {
      await browser.close()
    }
  })
}

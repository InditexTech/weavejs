// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { createServer } from 'node:http'
import { readFileSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'

const TEXT = new Set(['.md', '.json', '.jsonl', '.txt', '.html'])

/**
 * Serves a built site on a random local port, rewriting the build's own site URL to the server's.
 * `rewrites` are extra [from, to] text replacements, used to point a prerelease build at a published version.
 */
export function serveSite(siteDir, builtUrl = 'http://localhost:5000', rewrites = []) {
  return new Promise((resolve) => {
    const server = createServer((request, response) => {
      const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '')
      let file = join(siteDir, path)
      try {
        if (statSync(file).isDirectory()) file = join(file, 'index.html')
        const extension = extname(file)
        let body = readFileSync(file)
        if (TEXT.has(extension)) {
          let text = body.toString().replaceAll(builtUrl, `http://127.0.0.1:${server.address().port}`)
          for (const [from, to] of rewrites) text = text.replaceAll(from, to)
          body = Buffer.from(text)
        }
        response.writeHead(200, { 'content-type': extension === '.md' ? 'text/markdown; charset=utf-8' : 'text/plain; charset=utf-8' })
        response.end(body)
      } catch {
        response.writeHead(404)
        response.end('not found')
      }
    })
    server.listen(0, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() }))
  })
}

// Throwaway search command for the evals: `node search.mjs "<query>" [limit]`.
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildIndex, searchChunks } from './search-lib.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const query = process.argv[2]
const limit = Number(process.argv[3] || 5)
if (!query) {
  console.error('usage: node search.mjs "<query>" [limit]')
  process.exit(2)
}
const manifest = JSON.parse(readFileSync(join(here, 'manifest.json'), 'utf8'))
const chunks = readFileSync(join(here, 'chunks.jsonl'), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line))
const byPage = new Map(manifest.pages.map((page) => [page.id, page]))
for (const { chunk, score } of searchChunks(buildIndex(chunks, manifest.pages), query, limit)) {
  const file = byPage.get(chunk.page).markdown.split('/_agent/pages/')[1]
  const text = chunk.content.replace(/\s+/g, ' ').slice(0, 300)
  console.log(`[${score.toFixed(1)}] ${chunk.page} > ${chunk.heading ?? chunk.section ?? '(intro)'}\n  file: .weave-docs/pages/${file}\n  ${text}\n`)
}

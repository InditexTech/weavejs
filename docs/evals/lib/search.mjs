// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Lexical search over the agent chunks. It is the retrieval baseline the evals measure and
// the engine of the throwaway search tool used by the search configurations. Nothing here
// ships to users.

const STOPWORDS = new Set(
  'a an and are as at be by can do does for from how i if in is it of on or so the to use using want we what when where which with you your my our should would'.split(
    ' '
  )
)
const K1 = 1.2
const B = 0.75

export function tokenize(text) {
  const tokens = []
  for (const word of text.split(/[^A-Za-z0-9]+/)) {
    if (!word) continue
    const whole = word.toLowerCase()
    const parts = word.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').split(' ')
    const all = parts.length > 1 ? [whole, ...parts.map((p) => p.toLowerCase())] : [whole]
    for (const token of all) {
      if (STOPWORDS.has(token) || token.length < 2) continue
      tokens.push(token.length > 3 && token.endsWith('s') && !token.endsWith('ss') ? token.slice(0, -1) : token)
    }
  }
  return tokens
}

function repeat(tokens, times) {
  return Array.from({ length: times }, () => tokens).flat()
}

/**
 * @param {Object[]} chunks - records of `chunks.jsonl`
 * @param {Object[]} pages - `manifest.json` pages, used for the symbols a page documents
 */
export function buildIndex(chunks, pages = []) {
  const symbolsByPage = new Map(pages.map((page) => [page.id, (page.symbols || []).join(' ')]))
  const docs = chunks.map((chunk) => {
    const tokens = [
      ...repeat(tokenize(chunk.title || ''), 3),
      ...repeat(tokenize(chunk.heading || chunk.section || ''), 2),
      ...repeat(tokenize(symbolsByPage.get(chunk.page) || ''), 3),
      ...tokenize(chunk.content || ''),
    ]
    const counts = new Map()
    for (const token of tokens) counts.set(token, (counts.get(token) || 0) + 1)
    return { chunk, counts, length: tokens.length }
  })
  const documentFrequency = new Map()
  for (const doc of docs) for (const token of doc.counts.keys()) documentFrequency.set(token, (documentFrequency.get(token) || 0) + 1)
  const averageLength = docs.reduce((sum, doc) => sum + doc.length, 0) / (docs.length || 1)
  return { docs, documentFrequency, averageLength }
}

export function searchChunks(index, query, limit = 10) {
  const terms = [...new Set(tokenize(query))]
  const n = index.docs.length
  const scored = []
  for (const doc of index.docs) {
    let score = 0
    for (const term of terms) {
      const frequency = doc.counts.get(term)
      if (!frequency) continue
      const df = index.documentFrequency.get(term)
      const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5))
      score += (idf * (frequency * (K1 + 1))) / (frequency + K1 * (1 - B + (B * doc.length) / index.averageLength))
    }
    if (score > 0) scored.push({ chunk: doc.chunk, score })
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit)
}

/** Ranks pages by their best chunk. Release notes are searched like any other page. */
export function searchPages(index, query, limit = 5) {
  const best = new Map()
  for (const { chunk, score } of searchChunks(index, query, 200)) {
    if (!best.has(chunk.page) || best.get(chunk.page).score < score) best.set(chunk.page, { page: chunk.page, score, chunk })
  }
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, limit)
}

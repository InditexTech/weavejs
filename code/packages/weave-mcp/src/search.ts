// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { Chunk, ManifestPage } from './types';

// Lexical (BM25) search over the published chunks. It is the same retrieval the evals measured
// (docs/evals/lib/search.mjs): hit@3 94.9% on the golden questions.

const STOPWORDS = new Set(
  'a an and are as at be by can do does for from how i if in is it of on or so the to use using want we what when where which with you your my our should would'.split(' ')
);
const K1 = 1.2;
const B = 0.75;

export function tokenize(text: string): string[] {
  const tokens: string[] = [];
  for (const word of text.split(/[^A-Za-z0-9]+/)) {
    if (!word) continue;
    const whole = word.toLowerCase();
    const parts = word
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
      .split(' ');
    const all = parts.length > 1 ? [whole, ...parts.map((part) => part.toLowerCase())] : [whole];
    for (const token of all) {
      if (STOPWORDS.has(token) || token.length < 2) continue;
      tokens.push(token.length > 3 && token.endsWith('s') && !token.endsWith('ss') ? token.slice(0, -1) : token);
    }
  }
  return tokens;
}

function repeat(tokens: string[], times: number): string[] {
  return Array.from({ length: times }, () => tokens).flat();
}

type Doc = { chunk: Chunk; counts: Map<string, number>; length: number };

export type SearchIndex = {
  docs: Doc[];
  documentFrequency: Map<string, number>;
  averageLength: number;
};

export type SearchHit = {
  page: string;
  title: string;
  section?: string;
  url: string;
  score: number;
  snippet: string;
};

export function buildIndex(chunks: Chunk[], pages: ManifestPage[] = []): SearchIndex {
  const symbolsByPage = new Map(pages.map((page) => [page.id, (page.symbols ?? []).join(' ')]));
  const docs = chunks.map((chunk): Doc => {
    const tokens = [
      ...repeat(tokenize(chunk.title || ''), 3),
      ...repeat(tokenize(chunk.section || ''), 2),
      ...repeat(tokenize(symbolsByPage.get(chunk.page) || ''), 3),
      ...tokenize(chunk.content || ''),
    ];
    const counts = new Map<string, number>();
    for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
    return { chunk, counts, length: tokens.length };
  });
  const documentFrequency = new Map<string, number>();
  for (const doc of docs) for (const token of doc.counts.keys()) documentFrequency.set(token, (documentFrequency.get(token) ?? 0) + 1);
  const averageLength = docs.reduce((sum, doc) => sum + doc.length, 0) / (docs.length || 1);
  return { docs, documentFrequency, averageLength };
}

/** Best chunk per page, highest score first. */
export function search(index: SearchIndex, query: string, limit = 5): SearchHit[] {
  const terms = [...new Set(tokenize(query))];
  const n = index.docs.length;
  const best = new Map<string, SearchHit>();
  for (const doc of index.docs) {
    let score = 0;
    for (const term of terms) {
      const frequency = doc.counts.get(term);
      if (!frequency) continue;
      const df = index.documentFrequency.get(term) ?? 0;
      const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5));
      score += (idf * (frequency * (K1 + 1))) / (frequency + K1 * (1 - B + (B * doc.length) / index.averageLength));
    }
    if (score <= 0) continue;
    const current = best.get(doc.chunk.page);
    if (!current || current.score < score) {
      best.set(doc.chunk.page, {
        page: doc.chunk.page,
        title: doc.chunk.title,
        section: doc.chunk.section,
        url: doc.chunk.url,
        score,
        snippet: doc.chunk.content.replace(/\s+/g, ' ').slice(0, 280),
      });
    }
  }
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, limit);
}

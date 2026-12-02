// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_OUTPUT_CHARS = 12000;
const PACKAGE_ORDER = ['weave-sdk', 'weave-types', 'weave-react'];

export type Declaration = {
  /** Package and file the declaration was read from, for example `@inditextech/weave-sdk/dist/types.d.ts`. */
  source: string;
  text: string;
  truncated: boolean;
};

function packageRank(name: string): number {
  const index = PACKAGE_ORDER.indexOf(name);
  return index === -1 ? PACKAGE_ORDER.length : index;
}

type DeclarationFile = { source: string; file: string; rank: number };

/** The `.d.ts` files of the Weave.js packages of one `node_modules/@inditextech` folder. */
function filesOfScope(scope: string, seen: Set<string>): DeclarationFile[] {
  const files: DeclarationFile[] = [];
  for (const name of readdirSync(scope)) {
    if (!name.startsWith('weave-') || seen.has(name)) continue;
    seen.add(name);
    const dist = join(scope, name, 'dist');
    if (!existsSync(dist)) continue;
    for (const entry of readdirSync(dist).filter((candidate) => candidate.endsWith('.d.ts'))) {
      files.push({ source: `@inditextech/${name}/dist/${entry}`, file: join(dist, entry), rank: packageRank(name) });
    }
  }
  return files;
}

function declarationFiles(projectDir: string): { source: string; file: string }[] {
  const files: DeclarationFile[] = [];
  const seen = new Set<string>();
  let dir = resolve(projectDir);
  for (;;) {
    const scope = join(dir, 'node_modules', '@inditextech');
    if (existsSync(scope)) files.push(...filesOfScope(scope, seen));
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return files.sort((a, b) => a.rank - b.rank || a.source.localeCompare(b.source));
}

function jsDocBefore(text: string, start: number): number {
  let end = start;
  while (end > 0 && /\s/.test(text[end - 1])) end -= 1;
  if (!text.slice(0, end).endsWith('*/')) return start;
  const open = text.lastIndexOf('/**', end);
  return open === -1 ? start : open;
}

function declarationEnd(text: string, start: number, keyword: string): number {
  const bodyDeclaration = keyword === 'class' || keyword === 'interface' || keyword === 'enum';
  let depth = 0;
  for (let i = start; i < text.length; i += 1) {
    const char = text[i];
    if (char === '{') depth += 1;
    else if (char === '}') {
      depth -= 1;
      if (depth === 0 && bodyDeclaration) return i + 1;
    } else if (char === ';' && depth === 0) return i + 1;
  }
  return text.length;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}

/**
 * Finds the exported declaration of `name` in the Weave.js packages installed for a project, with
 * its doc comment. Returns `undefined` when no package is installed or the name is not declared.
 */
export function findDeclaration(projectDir: string, name: string): Declaration | undefined {
  if (!/^[A-Za-z_$][\w$]*$/.test(name)) return undefined;
  const pattern = new RegExp(String.raw`^(?:export\s+)?(?:declare\s+)?(?:abstract\s+)?(class|interface|type|enum|const|function)\s+${escapeRegExp(name)}\b`, 'm');
  for (const { source, file } of declarationFiles(projectDir)) {
    if (statSync(file).size > MAX_FILE_BYTES) continue;
    const text = readFileSync(file, 'utf8');
    const match = pattern.exec(text);
    if (!match) continue;
    const start = jsDocBefore(text, match.index);
    const end = declarationEnd(text, match.index, match[1]);
    const declaration = text.slice(start, end).trim();
    const truncated = declaration.length > MAX_OUTPUT_CHARS;
    return { source, text: truncated ? declaration.slice(0, MAX_OUTPUT_CHARS) : declaration, truncated };
  }
  return undefined;
}

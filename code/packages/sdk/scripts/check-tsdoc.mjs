// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Fails when a public member of the core extension-point classes has no doc comment,
// or when such a class has no doc comment linking to the latest-stable documentation.
//
//   node scripts/check-tsdoc.mjs
//
// Core classes: Weave, WeaveNode, WeaveAction, WeavePlugin.

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const PKG_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const CORE_CLASSES = [
  { name: 'Weave', file: 'src/weave.ts' },
  { name: 'WeaveNode', file: 'src/nodes/node.ts' },
  { name: 'WeaveAction', file: 'src/actions/action.ts' },
  { name: 'WeavePlugin', file: 'src/plugins/plugin.ts' },
];

export const DOCS_LINK = 'https://inditextech.github.io/weavejs/latest/';

function hasModifier(node, kind) {
  return (ts.getModifiers(node) ?? []).some((m) => m.kind === kind);
}

function isPublic(member) {
  if (hasModifier(member, ts.SyntaxKind.PrivateKeyword)) return false;
  if (hasModifier(member, ts.SyntaxKind.ProtectedKeyword)) return false;
  if (member.name && ts.isPrivateIdentifier(member.name)) return false;
  return true;
}

function memberLabel(member) {
  if (ts.isConstructorDeclaration(member)) return 'constructor';
  const name = member.name ? member.name.getText() : '<anonymous>';
  if (ts.isGetAccessor(member)) return `get ${name}`;
  if (ts.isSetAccessor(member)) return `set ${name}`;
  return name;
}

function docText(node) {
  return (node.jsDoc ?? []).map((d) => d.getText()).join('\n');
}

/** True when a token of the comment starts with the docs link, so a link that merely mentions it does not count. */
export function linksToDocs(text) {
  return text.split(/[\s({<[]+/).some((token) => token.startsWith(DOCS_LINK));
}

const DOCUMENTED_KINDS = [ts.isMethodDeclaration, ts.isPropertyDeclaration, ts.isGetAccessor, ts.isSetAccessor, ts.isConstructorDeclaration];

function memberKey(member) {
  if (ts.isConstructorDeclaration(member)) return 'constructor';
  const prefix = hasModifier(member, ts.SyntaxKind.StaticKeyword) ? 'static ' : '';
  return `${prefix}${member.name.getText()}`;
}

/**
 * Accessor pairs and overloads share one doc comment: a name is documented
 * when any of its declarations carries one.
 */
function collectDocumented(node) {
  const documented = new Map();
  for (const member of node.members) {
    if (!isPublic(member) || !DOCUMENTED_KINDS.some((is) => is(member))) continue;
    const key = memberKey(member);
    const entry = documented.get(key) ?? { label: memberLabel(member), ok: false };
    if (docText(member).length > 0) entry.ok = true;
    documented.set(key, entry);
  }
  return documented;
}

/** Returns problems found in `source` for the class called `className`. */
export function checkClass(source, className, fileName = 'file.ts') {
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true);
  const problems = [];
  let found = false;

  sf.forEachChild((node) => {
    if (!ts.isClassDeclaration(node) || node.name?.text !== className) return;
    found = true;

    if (!linksToDocs(docText(node))) {
      problems.push(`${className}: class doc comment must link to ${DOCS_LINK}...`);
    }

    const documented = collectDocumented(node);
    for (const { label, ok } of documented.values()) {
      if (!ok) problems.push(`${className}.${label}: missing doc comment`);
    }
  });

  if (!found) problems.push(`${className}: class not found in ${fileName}`);
  return problems;
}

export function checkAll(read = (f) => readFileSync(resolve(PKG_ROOT, f), 'utf8')) {
  return CORE_CLASSES.flatMap(({ name, file }) => checkClass(read(file), name, file));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const problems = checkAll();
  for (const p of problems) console.error(p);
  if (problems.length) {
    console.error(`\n${problems.length} documentation problem(s) in core classes.`);
    process.exit(1);
  }
  console.log('Core classes fully documented.');
}

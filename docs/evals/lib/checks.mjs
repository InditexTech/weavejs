// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import ts from 'typescript'

// A check is `{ kind: 'new' | 'call', name, arg0?, property?: [key, value], describe }`.
//   new:  `new Name(...)`
//   call: `name(...)` or `x.name(...)`
//   arg0: the first argument is this string literal
//   property: somewhere inside the arguments there is `key: value` (string or number literal)
//   hasProperty: somewhere inside the arguments there is a property called `key`, with any value
//   class: a class declaration that extends `extends` and declares every method in `methods`
//   absent-new: there is NO `new Name(...)` (for APIs that must be gone)

function literalOf(node) {
  if (!node) return undefined
  if (ts.isStringLiteralLike(node)) return node.text
  if (ts.isNumericLiteral(node)) return Number(node.text)
  return undefined
}

function hasProperty(args, [key, value]) {
  let found = false
  const visit = (node) => {
    if (found) return
    if (ts.isPropertyAssignment(node) && (ts.isIdentifier(node.name) || ts.isStringLiteralLike(node.name)) && node.name.text === key && literalOf(node.initializer) === value) {
      found = true
      return
    }
    ts.forEachChild(node, visit)
  }
  for (const arg of args) visit(arg)
  return found
}

function hasPropertyKey(args, key) {
  let found = false
  const visit = (node) => {
    if (found) return
    const named = ts.isPropertyAssignment(node) || ts.isShorthandPropertyAssignment(node) || ts.isMethodDeclaration(node)
    if (named && node.name && (ts.isIdentifier(node.name) || ts.isStringLiteralLike(node.name)) && node.name.text === key) {
      found = true
      return
    }
    ts.forEachChild(node, visit)
  }
  for (const arg of args) visit(arg)
  return found
}

function calleeName(expression) {
  if (ts.isIdentifier(expression)) return expression.text
  if (ts.isPropertyAccessExpression(expression)) return expression.name.text
  return undefined
}

function classMatches(node, check) {
  if (!ts.isClassDeclaration(node)) return false
  const extendsName = node.heritageClauses
    ?.find((clause) => clause.token === ts.SyntaxKind.ExtendsKeyword)
    ?.types.map((type) => type.expression.getText())
  if (check.extends && !extendsName?.includes(check.extends)) return false
  const methods = new Set(node.members.filter((member) => ts.isMethodDeclaration(member) && member.name).map((member) => member.name.getText()))
  return (check.methods ?? []).every((method) => methods.has(method))
}

export function runCheck(sourceFile, check) {
  if (check.kind === 'absent-new') {
    let present = false
    const visit = (node) => {
      if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === check.name) present = true
      if (!present) ts.forEachChild(node, visit)
    }
    visit(sourceFile)
    return !present
  }
  if (check.kind === 'class') {
    let found = false
    const visit = (node) => {
      if (classMatches(node, check)) found = true
      if (!found) ts.forEachChild(node, visit)
    }
    visit(sourceFile)
    return found
  }
  let matched = false
  const visit = (node) => {
    if (matched) return
    const isNew = check.kind === 'new' && ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === check.name
    const isCall = check.kind === 'call' && ts.isCallExpression(node) && calleeName(node.expression) === check.name
    if (isNew || isCall) {
      const args = node.arguments ? [...node.arguments] : []
      const arg0Ok = check.arg0 === undefined || literalOf(args[0]) === check.arg0
      const propertyOk = !check.property || hasProperty(args, check.property)
      const keyOk = !check.hasProperty || hasPropertyKey(args, check.hasProperty)
      if (arg0Ok && propertyOk && keyOk) matched = true
    }
    if (!matched) ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return matched
}

export function runChecks(source, checks, fileName = 'solution.ts') {
  const sourceFile = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true)
  return checks.map((check) => ({ description: check.describe, ok: runCheck(sourceFile, check) }))
}

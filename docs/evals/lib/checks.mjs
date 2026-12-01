// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import ts from 'typescript'

// A check is `{ kind: 'new' | 'call', name, arg0?, property?: [key, value], describe }`.
//   new:  `new Name(...)`
//   call: `name(...)` or `x.name(...)`
//   arg0: the first argument is this string literal
//   property: somewhere inside the arguments there is `key: value` (string or number literal)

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

function calleeName(expression) {
  if (ts.isIdentifier(expression)) return expression.text
  if (ts.isPropertyAccessExpression(expression)) return expression.name.text
  return undefined
}

export function runCheck(sourceFile, check) {
  let matched = false
  const visit = (node) => {
    if (matched) return
    const isNew = check.kind === 'new' && ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === check.name
    const isCall = check.kind === 'call' && ts.isCallExpression(node) && calleeName(node.expression) === check.name
    if (isNew || isCall) {
      const args = node.arguments ? [...node.arguments] : []
      const arg0Ok = check.arg0 === undefined || literalOf(args[0]) === check.arg0
      const propertyOk = !check.property || hasProperty(args, check.property)
      if (arg0Ok && propertyOk) matched = true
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

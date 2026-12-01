// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

'use strict'

const AGENT_DIR = '_agent'

// Antora publishes component `ROOT` without a component segment: `/<version>/<module>/...`.
function versionPrefix(componentName, version) {
  const parts = []
  if (componentName && componentName !== 'ROOT') parts.push(componentName)
  if (version) parts.push(version)
  return parts.join('/')
}

function join(...segments) {
  return segments.filter(Boolean).join('/')
}

function markdownPath(prefix, module, relative) {
  return join(prefix, AGENT_DIR, 'pages', module, relative.replace(/\.adoc$/, '.md'))
}

function artifactPath(prefix, name) {
  return join(prefix, AGENT_DIR, name)
}

function siteArtifactPath(name) {
  return join(AGENT_DIR, name)
}

function absolute(baseUrl, path) {
  return `${baseUrl || ''}/${path}`
}

module.exports = { AGENT_DIR, versionPrefix, markdownPath, artifactPath, siteArtifactPath, absolute }

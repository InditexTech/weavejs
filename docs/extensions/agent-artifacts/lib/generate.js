// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

'use strict'

const { buildChunks } = require('./chunks')
const { rewriteLinks } = require('./links')
const { pageMarkdown } = require('./markdown')
const { pageIdOf, readMetadata } = require('./metadata')
const { absolute, artifactPath, markdownPath, siteArtifactPath, versionPrefix } = require('./paths')

// Landing pages use `home` or a variant such as `home-single`; they are marketing surface, not documentation.
const HOME_LAYOUT = /^home(-|$)/
const INDEX_BUDGET_BYTES = 40 * 1024
const KIND_ORDER = ['overview', 'guide', 'node', 'action', 'plugin', 'store', 'reference', 'release-notes']

function isEligible(page, componentVersion) {
  return (
    page.out &&
    page.src.component === componentVersion.name &&
    page.src.version === componentVersion.version &&
    page.asciidoc?.doctitle &&
    !HOME_LAYOUT.test(page.asciidoc?.attributes?.['page-layout'] || '')
  )
}

function json(value) {
  return Buffer.from(JSON.stringify(value, null, 2) + '\n')
}

/**
 * Generates every per-version artifact: page Markdown, chunks, manifest.
 *
 * @param {Object} params
 * @param {Object} params.component - Antora component (`name`)
 * @param {Object} params.componentVersion - `{ name, version, title, prerelease, navigation }`
 * @param {Object[]} params.pages - every page of the catalog
 * @param {String} params.baseUrl - absolute site URL without trailing slash ('' for none)
 * @param {Boolean} params.isLatest - this version is the latest stable one
 * @returns {{ files: {path: String, contents: Buffer}[], errors: String[], entries: Object[], prefix: String, moduleTitles: Map }}
 */
function generateVersion({ component, componentVersion, pages, baseUrl, isLatest }) {
  const prefix = versionPrefix(component.name, componentVersion.version)
  const moduleTitles = new Map()
  for (const tree of componentVersion.navigation || []) {
    if (tree.module) moduleTitles.set(tree.module, tree.title || tree.module)
  }

  // Antora's page order varies between runs; sort so the artifacts are reproducible.
  const eligible = pages
    .filter((page) => isEligible(page, componentVersion))
    .sort((a, b) => (pageIdOf(a) < pageIdOf(b) ? -1 : pageIdOf(a) > pageIdOf(b) ? 1 : 0))
  const knownPageIds = new Set(eligible.map(pageIdOf))
  const files = []
  const errors = []
  const entries = []
  const chunkLines = []

  const pageUrlOf = (page) => absolute(baseUrl, page.pub.url.replace(/^\//, ''))
  const markdownByPageUrl = new Map(
    eligible.map((page) => [
      pageUrlOf(page).replace(/\/$/, ''),
      absolute(baseUrl, markdownPath(prefix, page.src.module, page.src.relative)),
    ])
  )

  for (const page of eligible) {
    const id = pageIdOf(page)
    const title = page.asciidoc.doctitle
    const { module, relative } = page.src
    const pageUrl = pageUrlOf(page)
    const mdPath = markdownPath(prefix, module, relative)
    const html = rewriteLinks(page.contents.toString(), { pageUrl, markdownByPageUrl })

    const { metadata, errors: metadataErrors } = readMetadata(page, knownPageIds)
    errors.push(...metadataErrors)

    let replacedByUrl
    if (metadata.replacedBy) {
      const target = eligible.find((candidate) => pageIdOf(candidate) === metadata.replacedBy)
      replacedByUrl = absolute(baseUrl, markdownPath(prefix, target.src.module, target.src.relative))
    }

    files.push({
      path: mdPath,
      contents: Buffer.from(pageMarkdown({ title, url: pageUrl, metadata, replacedByUrl, html })),
    })

    const entry = { id, title, module, kind: metadata.kind, url: pageUrl, markdown: absolute(baseUrl, mdPath) }
    const description = page.asciidoc.attributes?.description
    if (description) entry.description = description
    if (metadata.since) entry.since = metadata.since
    if (metadata.deprecated) entry.deprecated = true
    if (metadata.replacedBy) entry.replacedBy = metadata.replacedBy
    if (metadata.symbols) entry.symbols = metadata.symbols
    entries.push(entry)

    const moduleTitle = moduleTitles.get(module) || module
    for (const chunk of buildChunks(html)) {
      chunkLines.push(
        JSON.stringify({
          id: chunk.id ? `${id}#${chunk.id}` : id,
          page: id,
          title,
          section: chunk.heading,
          hierarchy: [moduleTitle, ...chunk.ancestors],
          module,
          kind: metadata.kind,
          url: chunk.id ? `${pageUrl}#${chunk.id}` : pageUrl,
          content: chunk.markdown,
        })
      )
    }
  }

  files.push({ path: artifactPath(prefix, 'chunks.jsonl'), contents: Buffer.from(chunkLines.join('\n') + '\n') })
  files.push({
    path: artifactPath(prefix, 'manifest.json'),
    contents: json({
      schema: 1,
      component: component.name,
      title: componentVersion.title,
      version: componentVersion.version,
      prerelease: Boolean(componentVersion.prerelease),
      latest: Boolean(isLatest),
      versions: absolute(baseUrl, siteArtifactPath('versions.json')),
      pages: entries,
    }),
  })

  return { files, errors, entries, prefix, moduleTitles }
}

function latestStable(component) {
  return component.versions.find((componentVersion) => !componentVersion.prerelease)
}

/**
 * Version index listing every published version of every component. A version is
 * `latest` only when it is the newest stable release; with no stable release (a fresh
 * site, a local dev build) nothing is marked latest.
 */
function buildVersionsFile({ components, baseUrl }) {
  const versions = []
  for (const component of components) {
    const latest = latestStable(component)
    for (const componentVersion of component.versions) {
      const prefix = versionPrefix(component.name, componentVersion.version)
      versions.push({
        component: component.name,
        version: componentVersion.version,
        prerelease: Boolean(componentVersion.prerelease),
        latest: latest === componentVersion,
        url: absolute(baseUrl, `${prefix}/`),
        manifest: absolute(baseUrl, artifactPath(prefix, 'manifest.json')),
      })
    }
  }
  return { path: siteArtifactPath('versions.json'), contents: json({ schema: 1, versions }) }
}

/**
 * Agent index (`index.md`) for the latest stable version: page titles, Markdown URLs
 * and descriptions grouped by module. Release-notes pages are left out of it.
 *
 * @returns {{ file: Object, size: Number, overBudget: Boolean }}
 */
function buildAgentIndex({ component, componentVersion, entries, moduleTitles, summary, baseUrl }) {
  const prefix = versionPrefix(component.name, componentVersion.version)
  const byModule = new Map()
  const releaseNotesIndex = entries.find(
    (entry) => entry.kind === 'release-notes' && /\/release-notes\/index\.md$/.test(entry.markdown)
  )
  for (const entry of entries) {
    if (entry.kind === 'release-notes') continue
    if (!byModule.has(entry.module)) byModule.set(entry.module, [])
    byModule.get(entry.module).push(entry)
  }

  const moduleOrder = [...moduleTitles.keys()]
  const modules = [...byModule.keys()].sort((a, b) => {
    const ia = moduleOrder.indexOf(a)
    const ib = moduleOrder.indexOf(b)
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
  })

  const name = componentVersion.title || component.title || component.name
  const lines = [`# ${name} (${componentVersion.version}) - agent index`, '']
  if (summary) lines.push(`> ${summary}`, '')
  lines.push(
    `Documentation for version ${componentVersion.version}${componentVersion.prerelease ? ' (prerelease)' : ''}. Every link is the Markdown rendition of a page.`,
    `Page metadata: ${absolute(baseUrl, artifactPath(prefix, 'manifest.json'))}. Other versions: ${absolute(baseUrl, siteArtifactPath('versions.json'))}.`
  )
  if (releaseNotesIndex) lines.push(`Release notes: ${releaseNotesIndex.markdown}.`)

  for (const module of modules) {
    lines.push('', `## ${moduleTitles.get(module) || module}`, '')
    const sorted = byModule
      .get(module)
      .slice()
      .sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.title.localeCompare(b.title))
    for (const entry of sorted) {
      const flag = entry.deprecated && !/deprecated/i.test(entry.title) ? ' (deprecated)' : ''
      const description = entry.description ? `: ${entry.description}` : ''
      lines.push(`- [${entry.title}${flag}](${entry.markdown})${description}`)
    }
  }

  const contents = Buffer.from(lines.join('\n') + '\n')
  const fileName = component.name === 'ROOT' ? 'index.md' : `${component.name}/index.md`
  return {
    file: { path: siteArtifactPath(fileName), contents },
    size: contents.length,
    overBudget: contents.length > INDEX_BUDGET_BYTES,
  }
}

module.exports = { generateVersion, buildVersionsFile, buildAgentIndex, latestStable, INDEX_BUDGET_BYTES }

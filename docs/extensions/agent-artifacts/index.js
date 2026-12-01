// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

'use strict'

const siteUrlParts = require('@inditextech/docouture-antora-extensions/lib/site-url')
const {
  INDEX_BUDGET_BYTES,
  buildAgentIndex,
  buildVersionsFile,
  generateVersion,
  latestStable,
} = require('./lib/generate')

/**
 * Publishes agent-ready artifacts next to the HTML site: per-page Markdown with code,
 * section chunks, a page manifest per version, a version index and an agent index of the
 * latest stable version. Everything lives under `_agent/`, so it never collides with the
 * site's own pages, search index or `llms.txt` files.
 *
 * Runs on `navigationBuilt`, after docouture's nav-modules extension has stamped module
 * titles on `componentVersion.navigation`, so this extension must be registered after it.
 * Problems (unknown page kind, unknown replacement, oversized index) are logged as errors,
 * which fail the build under the playbook's `runtime.log.failure_level: error`.
 */
module.exports.register = function register(context) {
  const logger = context.getLogger('weave-agent-artifacts')
  const descriptors = new Map()

  context.on('contentAggregated', ({ contentAggregate }) => {
    for (const bucket of contentAggregate) {
      if (bucket.llms) descriptors.set(`${bucket.version}@${bucket.name}`, bucket.llms)
    }
  })

  context.on('navigationBuilt', ({ contentCatalog, siteCatalog, playbook }) => {
    const { baseUrl } = siteUrlParts(playbook.site?.url)
    const components = contentCatalog.getComponents()
    const pages = contentCatalog.getPages((page) => page.out)
    const add = (file) =>
      siteCatalog.addFile({ contents: file.contents, out: { path: file.path }, pub: { url: `/${file.path}` } })

    let totalFiles = 0
    for (const component of components) {
      const latest = latestStable(component) || component.latest
      for (const componentVersion of component.versions) {
        const isLatest = componentVersion === latest
        const result = generateVersion({ component, componentVersion, pages, baseUrl, isLatest })
        for (const message of result.errors) logger.error(message)
        result.files.forEach(add)
        totalFiles += result.files.length
        logger.info('%s@%s: %s pages -> %s/_agent', component.name, componentVersion.version, result.entries.length, result.prefix)

        if (isLatest) {
          const summary = descriptors.get(`${componentVersion.version}@${componentVersion.name}`)?.summary
          const index = buildAgentIndex({
            component,
            componentVersion,
            entries: result.entries,
            moduleTitles: result.moduleTitles,
            summary,
            baseUrl,
          })
          if (index.overBudget) {
            logger.error('Agent index %s is %s bytes, over the %s byte budget', index.file.path, index.size, INDEX_BUDGET_BYTES)
          }
          add(index.file)
          totalFiles += 1
        }
      }
    }

    add(buildVersionsFile({ components, baseUrl }))
    logger.info('agent artifacts: %s files written under _agent', totalFiles + 1)
  })
}

// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

'use strict'

const DUMMY_ORIGIN = 'http://agent-artifacts.invalid'
const SKIPPED = /^(?:[a-z][a-z0-9+.-]*:|#|\/\/)/i

function stripTrailingSlash(url) {
  return url.replace(/\/$/, '')
}

/**
 * The HTML pages link to each other with path-relative hrefs, which mean nothing from a
 * Markdown file stored elsewhere. Rewrites `href` and `src` so that:
 *   - a link to a documentation page of the same version points at that page's Markdown,
 *   - any other site-relative link (images, assets, other sections) becomes absolute.
 * External links, `mailto:` and same-page `#anchors` are left alone.
 *
 * @param {String} html
 * @param {Object} options
 * @param {String} options.pageUrl - absolute URL of the page (or site-root-relative when the site has no URL)
 * @param {Map<String,String>} options.markdownByPageUrl - page URL (no trailing slash) -> Markdown URL
 */
function rewriteLinks(html, { pageUrl, markdownByPageUrl }) {
  const absolutePage = /^[a-z][a-z0-9+.-]*:/i.test(pageUrl)
  const base = absolutePage ? pageUrl : DUMMY_ORIGIN + pageUrl

  return html.replace(/\b(href|src)="([^"]*)"/g, (match, attribute, value) => {
    if (!value || SKIPPED.test(value)) return match
    let resolved
    try {
      resolved = new URL(value.replace(/&amp;/g, '&'), base)
    } catch {
      return match
    }
    const target = absolutePage ? `${resolved.origin}${resolved.pathname}` : resolved.pathname
    const markdown = attribute === 'href' ? markdownByPageUrl.get(stripTrailingSlash(target)) : undefined
    const rewritten = markdown ? `${markdown}${resolved.hash}` : `${target}${resolved.search}${resolved.hash}`
    return `${attribute}="${rewritten}"`
  })
}

module.exports = { rewriteLinks }

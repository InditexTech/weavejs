// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

'use strict'

const CODE = '<div class="listingblock"><div class="content"><pre class="shiki highlight"><code data-lang="ts">const x = 1;</code></pre></div></div>'

const STICKY_HTML = `
<div class="sect1"><h2 id="overview">Overview</h2><div class="sectionbody">
  <div class="paragraph"><p>A sticky note node.</p></div>
  <div class="sect2"><h3 id="import">Import</h3>${CODE}</div>
</div></div>`

function page({ module = 'main', relative = 'index.adoc', version = '5.12.0', title = 'A page', attributes = {}, html = '<div class="paragraph"><p>Hello</p></div>', url } = {}) {
  const segment = relative.replace(/\.adoc$/, '').replace(/\/?index$/, '')
  return {
    out: { path: 'x' },
    src: { component: 'ROOT', version, module, relative },
    pub: { url: url || `/${version}/${module}/${segment}${segment ? '/' : ''}` },
    contents: Buffer.from(html),
    asciidoc: { doctitle: title, attributes },
  }
}

function componentOf(versions) {
  const list = versions.map((v) => ({
    name: 'ROOT',
    version: v.version,
    title: 'Weave.js',
    prerelease: v.prerelease,
    navigation: [
      { module: 'main', title: 'Framework' },
      { module: 'sdk', title: 'SDK' },
    ],
  }))
  return { name: 'ROOT', title: 'Weave.js', versions: list, latest: list.find((v) => !v.prerelease) || list[0] }
}

module.exports = { page, componentOf, STICKY_HTML, CODE }

// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Run with: node --test .github/scripts/check-quickstart.test.mjs

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkPins, satisfies } from './check-quickstart.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const weave = Object.fromEntries(['react', 'renderer-konva-base', 'sdk', 'store-standalone', 'types'].map((name) => [`@inditextech/weave-${name}`, '{weave-version}']));

describe('satisfies', () => {
  it('handles the peer ranges the packages declare', () => {
    assert.equal(satisfies('18.3.1', '>= 18.2.0 && < 19'), true);
    assert.equal(satisfies('19.0.0', '>= 18.2.0 && < 19'), false);
    assert.equal(satisfies('18.1.9', '>= 18.2.0 && < 19'), false);
    assert.equal(satisfies('18.3.32', '>= 18.3.1 && < 19'), true);
  });
});

describe('checkPins', () => {
  const peers = { konva: '10.0.2', yjs: '13.6.27', react: '>= 18.2.0 && < 19' };

  it('accepts pins that match', () => {
    const example = { dependencies: { ...weave, konva: '10.0.2', yjs: '13.6.27', react: '18.3.1' } };
    assert.deepEqual(checkPins(example, peers), []);
  });

  it('reports a pin that differs and a React outside the range', () => {
    const example = { dependencies: { ...weave, konva: '10.0.3', yjs: '13.6.27', react: '19.0.0' } };
    const problems = checkPins(example, peers);
    assert.equal(problems.length, 2);
    assert.match(problems[0], /konva is 10\.0\.3, the packages pin 10\.0\.2/);
    assert.match(problems[1], /react is 19\.0\.0/);
  });

  it('requires the version placeholder for Weave.js packages', () => {
    const example = { dependencies: { ...weave, '@inditextech/weave-sdk': '5.12.0', konva: '10.0.2', yjs: '13.6.27', react: '18.3.1' } };
    assert.match(checkPins(example, peers)[0], /weave-sdk must use/);
  });
});

describe('the Quickstart example of this repository', () => {
  it('has pins that match the workspace packages', () => {
    const example = JSON.parse(readFileSync(join(ROOT, 'docs/src/modules/main/examples/quickstart/package.json'), 'utf8'));
    const peers = {};
    for (const dir of ['sdk', 'react', 'store-standalone', 'renderer-konva-base']) {
      Object.assign(peers, JSON.parse(readFileSync(join(ROOT, 'code/packages', dir, 'package.json'), 'utf8')).peerDependencies);
    }
    assert.deepEqual(checkPins(example, peers), []);
  });
});

// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Run with: node --test scripts/check-tsdoc.test.mjs

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DOCS_LINK, checkClass, linksToDocs } from './check-tsdoc.mjs';

const doc = (text) => `/** ${text} */`;

await describe('checkClass', async () => {
  await it('passes a fully documented class', () => {
    const src = `
      ${doc(`Thing. @see ${DOCS_LINK}sdk/`)}
      export class Thing {
        ${doc('a')} a = 1;
        ${doc('m')} m(): void {}
        private hidden = 2;
        protected prot(): void {}
      }`;
    assert.deepEqual(checkClass(src, 'Thing'), []);
  });

  await it('reports undocumented public members and ignores private/protected', () => {
    const src = `
      ${doc(`Thing ${DOCS_LINK}`)}
      export class Thing {
        a = 1;
        m(): void {}
        private hidden = 2;
        protected prot(): void {}
      }`;
    assert.deepEqual(checkClass(src, 'Thing'), [
      'Thing.a: missing doc comment',
      'Thing.m: missing doc comment',
    ]);
  });

  await it('treats overloads and accessor pairs as one documented name', () => {
    const src = `
      ${doc(DOCS_LINK)}
      export class Thing {
        ${doc('x')} get x(): number { return 1; }
        set x(v: number) {}
        ${doc('o')} o(a: string): void;
        o(a: number): void;
        o(a: any): void {}
      }`;
    assert.deepEqual(checkClass(src, 'Thing'), []);
  });

  await it('requires the class doc to link to the docs', () => {
    const src = `${doc('no link')} export class Thing {}`;
    assert.equal(checkClass(src, 'Thing').length, 1);
  });

  await it('reports a missing class', () => {
    assert.match(checkClass('export class Other {}', 'Thing')[0], /class not found/);
  });
});

await describe('linksToDocs', async () => {
  await it('accepts the link as a token of the comment', () => {
    assert.equal(linksToDocs(`See ${DOCS_LINK}sdk/`), true);
    assert.equal(linksToDocs(`{@link ${DOCS_LINK}sdk/}`), true);
  });

  await it('rejects a URL that only contains the link somewhere inside it', () => {
    assert.equal(linksToDocs(`https://evil.test/?u=${DOCS_LINK}`), false);
    assert.equal(linksToDocs('no link here'), false);
  });
});

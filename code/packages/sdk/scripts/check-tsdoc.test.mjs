// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Run with: node --test scripts/check-tsdoc.test.mjs

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DOCS_LINK, checkClass } from './check-tsdoc.mjs';

const doc = (text) => `/** ${text} */`;

describe('checkClass', () => {
  it('passes a fully documented class', () => {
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

  it('reports undocumented public members and ignores private/protected', () => {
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

  it('treats overloads and accessor pairs as one documented name', () => {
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

  it('requires the class doc to link to the docs', () => {
    const src = `${doc('no link')} export class Thing {}`;
    assert.equal(checkClass(src, 'Thing').length, 1);
  });

  it('reports a missing class', () => {
    assert.match(checkClass('export class Other {}', 'Thing')[0], /class not found/);
  });
});

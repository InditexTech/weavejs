// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { findDeclaration } from '../symbols';
import { tempDir, write } from './fixture';

const TYPES = `import Konva from 'konva';

/**
 * Base class for every action.
 *
 * @see https://inditextech.github.io/weavejs/latest/sdk/api-reference/actions/action/
 */
declare abstract class WeaveAction {
  /** Returns the name of the action. */
  getName(): string;
  trigger(cancelAction: () => void): unknown;
}

/** Draws rectangles. */
declare class WeaveRectangleToolAction extends WeaveAction {
  constructor(params?: { config?: { size?: number } });
  getName(): string;
}

type WeaveToolName = 'rectangleTool' | { custom: string } | 'moveTool';
declare const WEAVE_STORE_STANDALONE = "standalone";
interface WeaveConfig { store: unknown; nodes?: unknown[] }
export { WeaveAction, WeaveRectangleToolAction };
`;

function project(): string {
  const dir = tempDir('types');
  write(dir, 'node_modules/@inditextech/weave-sdk/dist/types.d.ts', TYPES);
  return dir;
}

describe('findDeclaration', () => {
  it('returns a class with its doc comment and body', () => {
    const found = findDeclaration(project(), 'WeaveRectangleToolAction');
    expect(found?.source).toBe('@inditextech/weave-sdk/dist/types.d.ts');
    expect(found?.text).toContain('/** Draws rectangles. */');
    expect(found?.text).toContain('constructor(params?: { config?: { size?: number } });');
    expect(found?.text.trim().endsWith('}')).toBe(true);
    expect(found?.text).not.toContain('WeaveToolName');
  });

  it('keeps the multi-line doc comment of an abstract class', () => {
    const found = findDeclaration(project(), 'WeaveAction');
    expect(found?.text).toContain('Base class for every action.');
    expect(found?.text).toContain('trigger(cancelAction');
  });

  it('returns a union type alias whose members contain braces', () => {
    const found = findDeclaration(project(), 'WeaveToolName');
    expect(found?.text).toBe("type WeaveToolName = 'rectangleTool' | { custom: string } | 'moveTool';");
  });

  it('returns constants and interfaces', () => {
    expect(findDeclaration(project(), 'WEAVE_STORE_STANDALONE')?.text).toContain('"standalone"');
    expect(findDeclaration(project(), 'WeaveConfig')?.text).toContain('nodes?: unknown[]');
  });

  it('returns undefined for an unknown name, an invalid name or when no types are installed', () => {
    expect(findDeclaration(project(), 'WeaveNothing')).toBeUndefined();
    expect(findDeclaration(project(), 'bad name')).toBeUndefined();
    expect(findDeclaration(tempDir('empty'), 'WeaveAction')).toBeUndefined();
  });

  it('finds the types of a monorepo root from a subdirectory', () => {
    const root = project();
    write(root, 'apps/web/package.json', '{}');
    expect(findDeclaration(`${root}/apps/web`, 'WeaveAction')).toBeDefined();
  });

  it('truncates very large declarations', () => {
    const dir = tempDir('big');
    write(dir, 'node_modules/@inditextech/weave-sdk/dist/types.d.ts', `declare class Big {\n${'  method(): void;\n'.repeat(2000)}}\n`);
    const found = findDeclaration(dir, 'Big');
    expect(found?.truncated).toBe(true);
    expect(found?.text.length).toBeLessThanOrEqual(12000);
  });
});

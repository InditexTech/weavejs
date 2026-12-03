// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

export { createServer, defaultCacheDir, SERVER_VERSION, type ServerOptions } from './server';
export { Artifacts, DEFAULT_DOCS_URL, httpFetcher, type ArtifactsOptions, type Fetcher } from './source';
export { detectProjectVersion, resolveVersion, type DetectedVersion, type Resolution } from './resolve';
export { findDeclaration, type Declaration } from './symbols';
export type { Chunk, Manifest, ManifestPage, VersionEntry, VersionsFile } from './types';

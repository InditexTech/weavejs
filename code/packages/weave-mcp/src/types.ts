// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

/** One page of a documented version, as listed in the published `manifest.json`. */
export type ManifestPage = {
  id: string;
  title: string;
  module: string;
  kind: string;
  url: string;
  markdown: string;
  description?: string;
  since?: string;
  deprecated?: boolean;
  replacedBy?: string;
  symbols?: string[];
};

export type Manifest = {
  schema: number;
  version: string;
  prerelease: boolean;
  latest: boolean;
  pages: ManifestPage[];
};

export type VersionEntry = {
  component: string;
  version: string;
  prerelease: boolean;
  latest: boolean;
  url: string;
  manifest: string;
};

export type VersionsFile = {
  schema: number;
  versions: VersionEntry[];
};

/** One heading-delimited section of a page, as listed in `chunks.jsonl`. */
export type Chunk = {
  id: string;
  page: string;
  title: string;
  section?: string;
  hierarchy: string[];
  module: string;
  kind: string;
  url: string;
  content: string;
};

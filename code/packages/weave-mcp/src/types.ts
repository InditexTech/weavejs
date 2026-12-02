// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

/** One page of a documented version, as listed in the published `manifest.json`. */
export type ManifestPage = {
  id: string;
  title: string;
  module: string;
  kind?: string | null;
  url: string;
  markdown: string;
  description?: string;
  since?: string | null;
  deprecated?: boolean;
  /** URL of the replacing page, as published. */
  replacedBy?: string | null;
  symbols?: string[];
};

export type Manifest = {
  schemaVersion: number;
  component?: string;
  version: string;
  prerelease: boolean;
  pages: ManifestPage[];
};

export type VersionEntry = {
  version: string;
  prerelease: boolean;
  latest: boolean;
  url: string;
  manifest: string;
  llms?: string;
};

/** The versions of the documented component, normalized from the published `versions.json`. */
export type VersionsFile = {
  versions: VersionEntry[];
};

/** One heading-delimited section of a page, as listed in `chunks.jsonl`. */
export type Chunk = {
  id: string;
  page: string;
  title: string;
  /** Heading of the section, from the published `heading`. */
  section?: string;
  hierarchy: string[];
  module: string;
  kind?: string | null;
  url: string;
  content: string;
};

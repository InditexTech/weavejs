// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs/promises';

const roomsFolder = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'rooms'
);

export const fetchRoom = async (docName: string) => {
  try {
    return await fs.readFile(path.join(roomsFolder, docName));
  } catch (e) {
    // Only a missing file means a new room
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
      return null;
    }
    throw e;
  }
};

// Errors must reach the server, so it keeps the room loaded and retries
export const persistRoom = async (
  docName: string,
  actualState: Uint8Array<ArrayBufferLike>
) => {
  await fs.mkdir(roomsFolder, { recursive: true });
  await fs.writeFile(path.join(roomsFolder, docName), actualState);
};

// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { fileURLToPath } from 'url'
import path from 'path'
import fs from 'fs/promises'
import express from 'express'
import { WeaveWebsocketsServer } from '@inditextech/weave-store-websockets/server' // <1>

// eslint-disable-next-line @typescript-eslint/naming-convention
const __filename = fileURLToPath(import.meta.url)
// eslint-disable-next-line @typescript-eslint/naming-convention
const __dirname = path.dirname(__filename)

const VALID_ROOM_WEBSOCKET_URL = /\/sync\/rooms\/(.*)/

const host = process.env.HOST || 'localhost'
const port = parseInt(process.env.PORT || '1234')

const app = express()

// prettier-ignore
const server = app.listen(port, host, (err: Error | undefined) => { // <2>
  if (err) throw err;

  // eslint-disable-next-line no-console
  console.log(`Server started: http://${host}:${port}\n`);
})

// prettier-ignore
const wss = new WeaveWebsocketsServer({ // <3>
  performUpgrade: async (request) => {
    return VALID_ROOM_WEBSOCKET_URL.test(request.url ?? "");
  }, // <4>
  extractRoomId: (request) => {
    const match = request.url?.match(VALID_ROOM_WEBSOCKET_URL);
    if (match) {
      return match[1];
    }
    return undefined;
  }, // <5>
  fetchRoom: async (docName: string) => {
    try {
      const roomsFile = path.join(__dirname, "rooms", docName);
      return await fs.readFile(roomsFile);
    } catch (e) {
      // Only a missing file means a new room
      if ((e as NodeJS.ErrnoException).code === "ENOENT") {
        return null;
      }
      throw e;
    }
  }, // <6>
  persistRoom: async (
    docName: string,
    actualState: Uint8Array<ArrayBufferLike>
  ) => {
    // Errors must reach the server, so it keeps the room loaded and retries
    const roomsFolder = path.join(__dirname, "rooms");
    await fs.mkdir(roomsFolder, { recursive: true });
    await fs.writeFile(path.join(roomsFolder, docName), actualState);
  }, // <7>
})

wss.handleUpgrade(server) // <8>

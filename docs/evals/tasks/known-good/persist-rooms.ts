import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { WeaveWebsocketsServer } from '@inditextech/weave-store-websockets/server';

const ROOMS = join(process.cwd(), 'rooms');

export function createRealtimeServer(): WeaveWebsocketsServer {
  return new WeaveWebsocketsServer({
    performUpgrade: async () => true,
    extractRoomId: (request) => new URL(request.url ?? '', 'http://localhost').searchParams.get('roomId') ?? '',
    fetchRoom: async (docName: string) => {
      try {
        return await readFile(join(ROOMS, docName));
      } catch {
        return null;
      }
    },
    persistRoom: async (docName: string, actualState: Uint8Array) => {
      await mkdir(ROOMS, { recursive: true });
      await writeFile(join(ROOMS, docName), actualState);
    },
  });
}

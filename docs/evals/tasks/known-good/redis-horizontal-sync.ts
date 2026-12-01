import { WeaveWebsocketsServer } from '@inditextech/weave-store-websockets/server';

export function createRealtimeServer(): WeaveWebsocketsServer {
  return new WeaveWebsocketsServer({
    performUpgrade: async () => true,
    extractRoomId: (request) => new URL(request.url ?? '', 'http://localhost').searchParams.get('roomId') ?? '',
    horizontalSyncHandlerConfig: {
      type: 'redis',
      config: { host: 'redis', port: 6379, keyPrefix: 'weave:' },
    },
  });
}

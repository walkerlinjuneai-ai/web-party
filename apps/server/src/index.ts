import { startRealtimeServer } from './socket-server.js';

const server = await startRealtimeServer();
console.log(`[party-pool] realtime server listening on :${server.port}`);

export * from './room-service.js';
export * from './room-handlers.js';
export * from './socket-server.js';

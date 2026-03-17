import { balloonPumpRushDefinition, dodgeDropDefinition } from '@party-pool/game-core';
import type { RoomService } from './room-service.js';

const DEMO_ROOM_CODE = 'PP88';

export interface RealtimeDemoRoomBootstrapResult {
  roomCode: string;
  roomId: string;
}

export function ensureRealtimeDemoRoom(roomService: RoomService): RealtimeDemoRoomBootstrapResult {
  const existing = roomService.findRoomByCode(DEMO_ROOM_CODE);
  if (existing) {
    return { roomCode: existing.code, roomId: existing.id };
  }

  const room = roomService.createRoom('screen-demo', {
    hostName: 'Demo Host',
    roomCode: DEMO_ROOM_CODE,
    settings: { roundCount: 2, gameMode: 'manual', allowReconnect: true }
  });

  roomService.queueGames(room.code, [balloonPumpRushDefinition.id, dodgeDropDefinition.id]);

  return { roomCode: room.code, roomId: room.id };
}

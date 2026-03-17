import type { ControllerInput, RoomCreateRequest, RoomJoinRequest } from '@party-pool/shared';
import type { RoomService } from './room-service.js';

export function createRoomHandlers(roomService: RoomService) {
  return {
    createRoom(hostConnectionId: string, request?: RoomCreateRequest) {
      return roomService.createRoom(hostConnectionId, request);
    },
    joinRoom(request: RoomJoinRequest) {
      return roomService.joinRoom(request);
    },
    setPlayerReady(roomCode: string, playerId: string, ready: boolean) {
      return roomService.updatePlayerReady(roomCode, playerId, ready);
    },
    queueGames(roomCode: string, gameIds: string[]) {
      return roomService.queueGames(roomCode, gameIds);
    },
    startRound(roomCode: string) {
      return roomService.startNextRound(roomCode);
    },
    submitInput(roomCode: string, playerId: string, input: ControllerInput) {
      roomService.submitInput(roomCode, playerId, input);
      return roomService.getRoundState(roomCode);
    },
    tick(roomCode: string, deltaMs: number) {
      return roomService.tick(roomCode, deltaMs);
    },
    finishRound(roomCode: string) {
      return roomService.finishRound(roomCode);
    },
    getRoomState(roomCode: string) {
      return roomService.toRoomState(roomCode);
    },
    getRoundState(roomCode: string) {
      return roomService.getRoundState(roomCode);
    },
    getFinalResult(roomCode: string) {
      return roomService.getFinalResult(roomCode);
    }
  };
}

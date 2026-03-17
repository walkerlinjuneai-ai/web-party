import { GameRegistry, balloonPumpRushDefinition, dodgeDropDefinition } from '@party-pool/game-core';
import { eventNames } from '@party-pool/shared';
import { createRoomHandlers } from './room-handlers.js';
import { RoomService } from './room-service.js';

export function runDemoLifecycle(): void {
  const registry = new GameRegistry();
  registry.register(balloonPumpRushDefinition);
  registry.register(dodgeDropDefinition);

  const roomService = new RoomService(registry);
  const handlers = createRoomHandlers(roomService);

  const room = handlers.createRoom('screen-1', {
    hostName: 'Host',
    settings: { roundCount: 2, gameMode: 'manual' }
  });

  const momo = handlers.joinRoom({ roomCode: room.code, playerName: 'Momo', color: 'pink' });
  const taro = handlers.joinRoom({ roomCode: room.code, playerName: 'Taro', color: 'blue' });

  handlers.setPlayerReady(room.code, momo.player.id, true);
  handlers.setPlayerReady(room.code, taro.player.id, true);
  handlers.queueGames(room.code, ['balloon-pump-rush', 'dodge-drop']);

  console.log(eventNames.roomState, handlers.getRoomState(room.code));
  console.log(eventNames.roundStart, handlers.startRound(room.code));
  console.log(eventNames.roundState, handlers.submitInput(room.code, momo.player.id, { type: 'tap' }));
  console.log(eventNames.roundState, handlers.submitInput(room.code, momo.player.id, { type: 'tap' }));
  console.log(eventNames.roundState, handlers.submitInput(room.code, taro.player.id, { type: 'tap' }));
  console.log(eventNames.roundState, handlers.tick(room.code, 12_000));
  console.log(eventNames.roundFinish, handlers.finishRound(room.code));
  console.log(eventNames.roomState, handlers.getRoomState(room.code));
  console.log(eventNames.matchFinalResult, handlers.getFinalResult(room.code));
}

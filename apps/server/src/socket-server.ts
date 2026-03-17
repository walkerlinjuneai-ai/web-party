import { createServer } from 'node:http';
import { GameRegistry, balloonPumpRushDefinition, dodgeDropDefinition, type GameRoundState } from '@party-pool/game-core';
import {
  eventNames,
  type ControllerInputEvent,
  type RealtimeClientToServerEvents,
  type RealtimeServerToClientEvents,
  type RoomCreateRequest,
  type RoomJoinRequest,
  type RoomWatchRequest,
  type TransportErrorEvent
} from '@party-pool/shared';
import { Server, type Socket } from 'socket.io';
import { ensureRealtimeDemoRoom } from './realtime-demo-room.js';
import { RoomService } from './room-service.js';

interface SocketData {
  roomCode?: string;
  playerId?: string;
  role?: 'screen' | 'controller';
}

type PartyPoolSocket = Socket<RealtimeClientToServerEvents, RealtimeServerToClientEvents, Record<string, never>, SocketData>;

function roomChannel(roomCode: string): string {
  return `room:${roomCode}`;
}

function toTransportError(error: unknown): TransportErrorEvent {
  if (error instanceof Error) {
    if (error.message.startsWith('Unknown room code')) {
      return { message: error.message, code: 'ROOM_NOT_FOUND' };
    }
    if (error.message === 'No active round') {
      return { message: error.message, code: 'NO_ACTIVE_ROUND' };
    }
    return { message: error.message, code: 'BAD_REQUEST' };
  }

  return { message: 'Unexpected realtime transport error.', code: 'INTERNAL_ERROR' };
}

export interface PartyPoolRealtimeServer {
  roomService: RoomService;
  io: Server<RealtimeClientToServerEvents, RealtimeServerToClientEvents, Record<string, never>, SocketData>;
  port: number;
  close(): Promise<void>;
}

export async function startRealtimeServer(port = Number(process.env.PORT ?? 4100)): Promise<PartyPoolRealtimeServer> {
  const registry = new GameRegistry();
  registry.register(balloonPumpRushDefinition);
  registry.register(dodgeDropDefinition);

  const roomService = new RoomService(registry);
  ensureRealtimeDemoRoom(roomService);

  const httpServer = createServer((request, response) => {
    if (request.url === '/health') {
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ ok: true }));
      return;
    }

    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ name: 'party-pool-server', transport: 'socket.io', port }));
  });

  const io = new Server<RealtimeClientToServerEvents, RealtimeServerToClientEvents, Record<string, never>, SocketData>(httpServer, {
    cors: { origin: '*' }
  });

  const emitRoomState = (roomCode: string): void => {
    io.to(roomChannel(roomCode)).emit(eventNames.roomState, roomService.toRoomState(roomCode));
  };

  const emitRoundState = (roomCode: string): void => {
    try {
      io.to(roomChannel(roomCode)).emit(eventNames.roundState, roomService.getRoundState(roomCode));
    } catch {
      // room may be in lobby/final result without active round yet
    }
  };

  const emitSnapshot = (roomCode: string): void => {
    emitRoomState(roomCode);
    emitRoundState(roomCode);
  };

  const handleCreateRoom = (socket: PartyPoolSocket, payload: RoomCreateRequest): void => {
    const room = roomService.createRoom(socket.id, payload);
    socket.data.roomCode = room.code;
    socket.data.role = 'screen';
    void socket.join(roomChannel(room.code));
    socket.emit(eventNames.roomCreated, {
      roomId: room.id,
      roomCode: room.code,
      joinUrl: `/controller?room=${room.code}`
    });
    emitRoomState(room.code);
  };

  const handleJoin = (socket: PartyPoolSocket, payload: RoomJoinRequest): void => {
    const { room, player, resumed } = roomService.joinRoom(payload);

    socket.data.roomCode = room.code;
    socket.data.playerId = player.id;
    socket.data.role = 'controller';
    void socket.join(roomChannel(room.code));

    socket.emit(eventNames.roomJoined, {
      roomId: room.id,
      playerId: player.id,
      reconnectToken: player.reconnectToken ?? '',
      resumed,
      player: {
        id: player.id,
        name: player.name,
        color: player.color,
        isReady: player.isReady
      }
    });

    emitSnapshot(room.code);
  };

  const handleWatch = (socket: PartyPoolSocket, payload: RoomWatchRequest): void => {
    const room = roomService.findRoomByCode(payload.roomCode);
    if (!room) {
      throw new Error(`Unknown room code ${payload.roomCode}`);
    }

    socket.data.roomCode = room.code;
    socket.data.role = payload.role;
    void socket.join(roomChannel(room.code));

    socket.emit(eventNames.roomWatched, {
      roomId: room.id,
      roomCode: room.code,
      role: payload.role
    });

    emitSnapshot(room.code);
  };

  io.on('connection', (socket) => {
    socket.on(eventNames.roomCreate, (payload) => {
      try {
        handleCreateRoom(socket, payload);
      } catch (error) {
        socket.emit(eventNames.transportError, toTransportError(error));
      }
    });

    socket.on(eventNames.roomWatch, (payload) => {
      try {
        handleWatch(socket, payload);
      } catch (error) {
        socket.emit(eventNames.transportError, toTransportError(error));
      }
    });

    socket.on(eventNames.roomJoin, (payload) => {
      try {
        handleJoin(socket, payload);
      } catch (error) {
        socket.emit(eventNames.transportError, toTransportError(error));
      }
    });

    socket.on(eventNames.playerReady, (payload) => {
      try {
        const roomCode = payload.roomCode ?? socket.data.roomCode;
        const playerId = socket.data.playerId;
        if (!roomCode || !playerId) {
          throw new Error('Join a room before setting ready state.');
        }
        roomService.updatePlayerReady(roomCode, playerId, payload.ready);
        emitRoomState(roomCode);
      } catch (error) {
        socket.emit(eventNames.transportError, toTransportError(error));
      }
    });

    socket.on(eventNames.gameQueue, (payload) => {
      try {
        const roomCode = payload.roomCode ?? socket.data.roomCode;
        if (!roomCode) {
          throw new Error('Watch or create a room before queueing games.');
        }
        roomService.queueGames(roomCode, payload.gameIds);
        emitRoomState(roomCode);
      } catch (error) {
        socket.emit(eventNames.transportError, toTransportError(error));
      }
    });

    socket.on(eventNames.roundStart, (payload) => {
      try {
        const roomCode = payload.roomCode ?? socket.data.roomCode;
        if (!roomCode) {
          throw new Error('Watch or create a room before starting a round.');
        }
        const startEvent = roomService.startNextRound(roomCode);
        io.to(roomChannel(roomCode)).emit(eventNames.roundStart, startEvent);
        emitSnapshot(roomCode);
      } catch (error) {
        socket.emit(eventNames.transportError, toTransportError(error));
      }
    });

    socket.on(eventNames.controllerInput, (payload: ControllerInputEvent) => {
      try {
        const roomCode = socket.data.roomCode;
        const playerId = socket.data.playerId;
        if (!roomCode || !playerId) {
          throw new Error('Join a room before sending controller input.');
        }
        roomService.submitInput(roomCode, playerId, payload.input, payload.ts);
        emitRoundState(roomCode);
        emitRoomState(roomCode);
      } catch (error) {
        socket.emit(eventNames.transportError, toTransportError(error));
      }
    });

    socket.on('disconnect', () => {
      const roomCode = socket.data.roomCode;
      const playerId = socket.data.playerId;
      if (!roomCode || !playerId) return;
      try {
        roomService.setPlayerConnection(roomCode, playerId, false);
        emitRoomState(roomCode);
      } catch {
        // room gone or stale socket; ignore
      }
    });
  });

  const tickTimer = setInterval(() => {
    const roomCodes = roomService.listActiveRoomCodes();
    const now = Date.now();

    for (const roomCode of roomCodes) {
      const room = roomService.findRoomByCode(roomCode);
      const activeRound = room?.activeRound;
      if (!room || !activeRound) continue;

      const deltaMs = Math.max(0, now - (activeRound.startedAt + activeRound.elapsedMs));
      if (deltaMs <= 0) continue;

      const roundState = roomService.tick(roomCode, deltaMs, now) as { state?: GameRoundState } | undefined;
      emitRoundState(roomCode);
      emitRoomState(roomCode);

      if (roundState?.state?.isFinished) {
        const result = roomService.finishRound(roomCode, now);
        io.to(roomChannel(roomCode)).emit(eventNames.roundFinish, result);
        io.to(roomChannel(roomCode)).emit(eventNames.roundResult, result);
        emitRoomState(roomCode);
        io.to(roomChannel(roomCode)).emit(eventNames.matchFinalResult, roomService.getFinalResult(roomCode));
      }
    }
  }, 250);

  await new Promise<void>((resolve) => {
    httpServer.listen(port, () => resolve());
  });

  return {
    roomService,
    io,
    port,
    close: async () => {
      clearInterval(tickTimer);
      await io.close();
      await new Promise<void>((resolve, reject) => {
        httpServer.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      });
    }
  };
}

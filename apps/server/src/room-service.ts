import { randomUUID } from 'node:crypto';
import { RoundEngine, type GameRegistry, type GameRoundState } from '@party-pool/game-core';
import type {
  ControllerInput,
  MatchFinalResultEvent,
  PlayerColor,
  PlayerPresence,
  RoomCreateRequest,
  RoomJoinRequest,
  RoomSnapshot,
  RoomStateEvent,
  RoundResultEvent,
  RoundStartEvent,
  RoundStateEvent as RoundStateSnapshot,
  ScoreboardEntry
} from '@party-pool/shared';

function randomCode(): string {
  return Math.random().toString(36).slice(2, 6).toUpperCase();
}

function createReconnectToken(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

interface ActiveRoundSession {
  engine: RoundEngine<GameRoundState>;
  startedAt: number;
}

export class RoomService {
  private readonly rooms = new Map<string, RoomSnapshot>();
  private readonly activeRounds = new Map<string, ActiveRoundSession>();

  constructor(private readonly registry: GameRegistry) {}

  createRoom(hostConnectionId: string, request: RoomCreateRequest = {}): RoomSnapshot {
    const roomCode = request.roomCode?.trim().toUpperCase() || randomCode();
    if (this.rooms.has(roomCode)) {
      throw new Error(`Room code ${roomCode} already exists`);
    }

    const now = Date.now();
    const room: RoomSnapshot = {
      id: `room_${randomUUID()}`,
      code: roomCode,
      hostConnectionId,
      hostName: request.hostName,
      status: 'lobby',
      players: [],
      gameQueue: [],
      currentRoundIndex: 0,
      scoreboard: [],
      settings: {
        roundCount: request.settings?.roundCount ?? 3,
        gameMode: request.settings?.gameMode ?? 'manual',
        allowReconnect: request.settings?.allowReconnect ?? true
      },
      createdAt: now,
      updatedAt: now
    };

    this.rooms.set(room.code, room);
    return room;
  }

  joinRoom(request: RoomJoinRequest): { room: RoomSnapshot; player: PlayerPresence; resumed: boolean } {
    const room = this.getRoomByCode(request.roomCode);
    const reconnectToken = request.reconnectToken?.trim();
    const existingPlayer = reconnectToken ? room.players.find((entry) => entry.reconnectToken === reconnectToken) : undefined;

    if (existingPlayer) {
      existingPlayer.name = request.playerName || existingPlayer.name;
      existingPlayer.color = (request.color as PlayerColor) || existingPlayer.color;
      existingPlayer.isConnected = true;
      room.updatedAt = Date.now();
      return { room, player: existingPlayer, resumed: true };
    }

    const player: PlayerPresence = {
      id: `player_${randomUUID()}`,
      name: request.playerName,
      color: request.color as PlayerColor,
      isConnected: true,
      isReady: false,
      reconnectToken: reconnectToken || createReconnectToken()
    };

    room.players.push(player);
    room.scoreboard.push({ playerId: player.id, roundScores: {}, totalScore: 0 });
    room.updatedAt = Date.now();

    return { room, player, resumed: false };
  }

  setPlayerConnection(roomCode: string, playerId: string, connected: boolean): RoomSnapshot {
    const room = this.getRoomByCode(roomCode);
    const player = room.players.find((entry) => entry.id === playerId);
    if (!player) throw new Error(`Unknown player ${playerId}`);
    player.isConnected = connected;
    room.updatedAt = Date.now();
    return room;
  }

  updatePlayerReady(roomCode: string, playerId: string, ready: boolean): RoomSnapshot {
    const room = this.getRoomByCode(roomCode);
    const player = room.players.find((entry) => entry.id === playerId);
    if (!player) throw new Error(`Unknown player ${playerId}`);
    player.isReady = ready;
    room.updatedAt = Date.now();
    return room;
  }

  queueGames(roomCode: string, gameIds: string[]): RoomSnapshot {
    const room = this.getRoomByCode(roomCode);
    room.gameQueue = gameIds.slice(0, room.settings.roundCount).map((gameId, index) => ({
      roundId: `round-${index + 1}`,
      gameId,
      order: index + 1,
      seed: Math.floor(Math.random() * 10_000)
    }));
    room.currentRoundIndex = 0;
    room.status = 'lobby';
    room.activeRound = undefined;
    this.activeRounds.delete(room.id);
    room.scoreboard = room.scoreboard.map((entry) => ({ ...entry, roundScores: {}, totalScore: 0, placement: undefined }));
    room.players.forEach((player) => {
      player.isReady = false;
    });
    room.updatedAt = Date.now();
    return room;
  }

  startNextRound(roomCode: string, now = Date.now()): RoundStartEvent {
    const room = this.getRoomByCode(roomCode);
    const queueItem = room.gameQueue[room.currentRoundIndex];
    if (!queueItem) {
      throw new Error('No queued round to start');
    }
    if (room.players.length === 0) {
      throw new Error('At least one player must join before starting.');
    }

    const definition = this.registry.get(queueItem.gameId);
    room.status = 'in_round';
    room.updatedAt = now;

    const engine = RoundEngine.create({
      room,
      definition,
      roundId: queueItem.roundId,
      seed: queueItem.seed,
      now
    }) as RoundEngine<GameRoundState>;

    room.activeRound = {
      id: queueItem.roundId,
      roomId: room.id,
      index: room.currentRoundIndex,
      gameId: queueItem.gameId,
      seed: queueItem.seed,
      durationMs: definition.durationMs,
      startedAt: now,
      controllerLayout: definition.controllerLayout,
      elapsedMs: 0
    };

    this.activeRounds.set(room.id, { engine, startedAt: now });

    return {
      roundId: queueItem.roundId,
      gameId: queueItem.gameId,
      seed: queueItem.seed,
      durationMs: definition.durationMs,
      controllerLayout: definition.controllerLayout
    };
  }

  submitInput(roomCode: string, playerId: string, input: ControllerInput, now = Date.now()): void {
    const room = this.getRoomByCode(roomCode);
    const session = this.activeRounds.get(room.id);
    if (!session) return;
    const player = room.players.find((entry) => entry.id === playerId);
    if (!player) return;
    session.engine.applyInput(player, input, now);
    this.syncActiveRound(roomCode, now);
  }

  tick(roomCode: string, deltaMs: number, now = Date.now()): RoundStateSnapshot<GameRoundState> | undefined {
    const room = this.getRoomByCode(roomCode);
    const session = this.activeRounds.get(room.id);
    if (!session) return undefined;
    session.engine.tick(deltaMs, now);
    return this.syncActiveRound(roomCode, now);
  }

  getRoundState(roomCode: string): RoundStateSnapshot<GameRoundState> {
    const room = this.getRoomByCode(roomCode);
    return this.requireRoundState(room);
  }

  finishRound(roomCode: string, now = Date.now()): RoundResultEvent {
    const room = this.getRoomByCode(roomCode);
    const session = this.activeRounds.get(room.id);
    if (!session) {
      throw new Error('No active round');
    }

    const result = session.engine.finish(now);
    room.scoreboard = result.scoreboard as ScoreboardEntry[];
    room.status = room.currentRoundIndex >= room.gameQueue.length - 1 ? 'final_result' : 'round_result';
    room.currentRoundIndex += 1;
    room.updatedAt = now;
    room.activeRound = undefined;
    this.activeRounds.delete(room.id);
    room.players.forEach((player) => {
      player.isReady = false;
    });

    return {
      roundId: result.summary.roundId,
      gameId: result.summary.gameId,
      rankings: result.summary.rankings
    };
  }

  getFinalResult(roomCode: string): MatchFinalResultEvent {
    const room = this.getRoomByCode(roomCode);
    const rankings = [...room.scoreboard]
      .sort((left, right) => right.totalScore - left.totalScore)
      .map((entry, index) => ({
        playerId: entry.playerId,
        playerName: room.players.find((player) => player.id === entry.playerId)?.name ?? entry.playerId,
        totalScore: entry.totalScore,
        placement: index + 1
      }));

    return {
      roomId: room.id,
      rankings
    };
  }

  toRoomState(roomCode: string): RoomStateEvent {
    const room = this.getRoomByCode(roomCode);
    return {
      roomId: room.id,
      roomCode: room.code,
      status: room.status,
      players: room.players,
      currentRoundIndex: room.currentRoundIndex,
      totalRounds: room.settings.roundCount,
      gameQueue: room.gameQueue,
      activeRound: room.activeRound,
      scoreboard: room.scoreboard
    };
  }

  findRoomByCode(roomCode: string): RoomSnapshot | undefined {
    return this.rooms.get(roomCode.trim().toUpperCase());
  }

  listActiveRoomCodes(): string[] {
    return [...this.rooms.values()].filter((room) => this.activeRounds.has(room.id)).map((room) => room.code);
  }

  private syncActiveRound(roomCode: string, now = Date.now()): RoundStateSnapshot<GameRoundState> {
    const room = this.getRoomByCode(roomCode);
    const snapshot = this.requireRoundState(room);
    if (room.activeRound) {
      room.activeRound.elapsedMs = snapshot.state.elapsedMs;
      room.activeRound.startedAt = snapshot.state.startedAt;
    }
    room.updatedAt = now;
    return {
      ...snapshot,
      elapsedMs: snapshot.state.elapsedMs
    };
  }

  private requireRoundState(room: RoomSnapshot): RoundStateSnapshot<GameRoundState> {
    const session = this.activeRounds.get(room.id);
    if (!session || !room.activeRound) {
      throw new Error('No active round');
    }

    const state = session.engine.state;
    return {
      roundId: room.activeRound.id,
      gameId: room.activeRound.gameId,
      status: room.status,
      elapsedMs: state.elapsedMs,
      durationMs: room.activeRound.durationMs,
      state,
      scoreboard: room.scoreboard
    };
  }

  private getRoomByCode(roomCode: string): RoomSnapshot {
    const room = this.rooms.get(roomCode.trim().toUpperCase());
    if (!room) throw new Error(`Unknown room code ${roomCode}`);
    return room;
  }
}

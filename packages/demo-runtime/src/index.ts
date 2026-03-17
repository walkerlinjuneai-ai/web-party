import { balloonPumpRushDefinition, type BalloonPumpRushRoundState } from '@party-pool/game-core';
import {
  createControllerInputEvent,
  eventNames,
  type ControllerInputEvent,
  type PlayerColor,
  type PlayerPresence,
  type RoomJoinedEvent,
  type RoomStateEvent,
  type RoundStateEvent
} from '@party-pool/shared';

const STORAGE_KEY = 'party-pool/demo/balloon-pump-rush';
const CHANNEL_NAME = 'party-pool-demo-runtime';
const ROOM_CODE = 'PP88';
const ROUND_ID = 'round-1';
const DEFAULT_DURATION_MS = balloonPumpRushDefinition.durationMs;
const BOT_PLAYERS: Array<{ id: string; name: string; color: PlayerColor }> = [
  { id: 'player-momo', name: 'Momo', color: 'pink' },
  { id: 'player-taro', name: 'Taro', color: 'sky' }
];

export interface DemoServerSnapshot {
  room: RoomStateEvent;
  round: RoundStateEvent<BalloonPumpRushRoundState>;
  lastInputEvent?: ControllerInputEvent;
  timeline: string[];
  updatedAt: number;
}

export interface DemoJoinDraft {
  roomCode: string;
  playerName: string;
  color: PlayerColor;
}

export interface DemoJoinResult {
  joined: RoomJoinedEvent;
  snapshot: DemoServerSnapshot;
}

export interface DemoTapResult {
  event: ControllerInputEvent;
  snapshot: DemoServerSnapshot;
}

export interface DemoRuntime {
  getSnapshot(): DemoServerSnapshot;
  subscribe(listener: (snapshot: DemoServerSnapshot) => void): () => void;
  join(draft: DemoJoinDraft): DemoJoinResult;
  tap(playerId: string): DemoTapResult;
  tick(now?: number): DemoServerSnapshot;
  reset(): DemoServerSnapshot;
}

export function createDemoRuntime(): DemoRuntime {
  const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;
  const listeners = new Set<(snapshot: DemoServerSnapshot) => void>();

  const notify = (snapshot: DemoServerSnapshot): void => {
    persistSnapshot(snapshot);
    channel?.postMessage({ type: 'snapshot' });
    listeners.forEach((listener) => listener(snapshot));
  };

  const handleStorage = (event: StorageEvent): void => {
    if (event.key !== STORAGE_KEY) return;
    listeners.forEach((listener) => listener(loadSnapshot()));
  };

  const handleChannel = (): void => {
    listeners.forEach((listener) => listener(loadSnapshot()));
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }
  channel?.addEventListener('message', handleChannel);

  const getSnapshot = (): DemoServerSnapshot => hydrateSnapshot(loadSnapshot());

  return {
    getSnapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          if (typeof window !== 'undefined') {
            window.removeEventListener('storage', handleStorage);
          }
          channel?.removeEventListener('message', handleChannel);
          channel?.close();
        }
      };
    },
    join(draft) {
      const snapshot = mutateSnapshot((current, now) => {
        const roomCode = draft.roomCode.trim().toUpperCase() || ROOM_CODE;
        if (roomCode !== current.room.roomCode) {
          throw new Error(`Demo room is fixed to ${current.room.roomCode} for now.`);
        }

        const existing = current.room.players.find((player) => player.name.toLowerCase() === draft.playerName.trim().toLowerCase());
        const playerId = existing?.id ?? `player-${slugify(draft.playerName) || now.toString(36)}`;
        const player: PlayerPresence = {
          id: playerId,
          name: draft.playerName.trim() || 'New Player',
          color: draft.color,
          isConnected: true,
          isReady: true,
          reconnectToken: `demo-${playerId}`
        };

        if (existing) {
          Object.assign(existing, player);
        } else {
          current.room.players.push(player);
          current.room.scoreboard.push({ playerId, roundScores: {}, totalScore: 0 });
        }

        current.round.state.players[playerId] ??= {
          playerId,
          score: 0,
          pumpCount: 0,
          balloonSize: 1
        };
        current.timeline = [
          `join → ${eventNames.roomJoin} (${player.name} / ${player.color})`,
          ...current.timeline
        ].slice(0, 8);
        current.updatedAt = now;

        return {
          joined: {
            roomId: current.room.roomId,
            playerId,
            reconnectToken: player.reconnectToken ?? `demo-${playerId}`,
            player: {
              id: playerId,
              name: player.name,
              color: player.color
            }
          }
        };
      });

      notify(snapshot.snapshot);
      return snapshot;
    },
    tap(playerId) {
      const result = mutateSnapshot((current, now) => {
        const player = current.room.players.find((entry) => entry.id === playerId);
        if (!player) {
          throw new Error('Join the demo room before tapping.');
        }

        advanceRound(current, now);
        const event = createControllerInputEvent({
          roundId: current.round.roundId,
          playerId,
          seq: (current.round.state.players[playerId]?.pumpCount ?? 0) + 1,
          input: { type: 'tap' as const },
          ts: now
        });

        balloonPumpRushDefinition.applyInput({
          room: toRoomSnapshot(current.room),
          round: current.round.state,
          player,
          input: event.input,
          now
        });

        current.lastInputEvent = event;
        current.timeline = [
          `controller tap → ${eventNames.controllerInput} → server applyInput → ${eventNames.roundState}`,
          `${player.name} pumpCount=${current.round.state.players[playerId]?.pumpCount ?? 0}`,
          ...current.timeline
        ].slice(0, 8);
        syncRoundMetadata(current, now);
        current.updatedAt = now;

        return { event };
      });

      notify(result.snapshot);
      return result;
    },
    tick(now = Date.now()) {
      const snapshot = mutateSnapshot((current) => {
        advanceRound(current, now);
        return {};
      }).snapshot;
      notify(snapshot);
      return snapshot;
    },
    reset() {
      const snapshot = createInitialSnapshot();
      notify(snapshot);
      return snapshot;
    }
  };
}

export function createInitialSnapshot(now = Date.now()): DemoServerSnapshot {
  const players: PlayerPresence[] = BOT_PLAYERS.map((player) => ({
    ...player,
    isConnected: true,
    isReady: true,
    reconnectToken: `demo-${player.id}`
  }));

  const room: RoomStateEvent = {
    roomId: 'room-demo-balloon',
    roomCode: ROOM_CODE,
    status: 'in_round',
    players,
    currentRoundIndex: 0,
    totalRounds: 1,
    gameQueue: [
      {
        roundId: ROUND_ID,
        gameId: balloonPumpRushDefinition.id,
        order: 1,
        seed: 42
      }
    ],
    activeRound: {
      id: ROUND_ID,
      roomId: 'room-demo-balloon',
      index: 0,
      gameId: balloonPumpRushDefinition.id,
      seed: 42,
      durationMs: DEFAULT_DURATION_MS,
      startedAt: now,
      controllerLayout: balloonPumpRushDefinition.controllerLayout,
      elapsedMs: 0
    },
    scoreboard: players.map((player) => ({
      playerId: player.id,
      roundScores: {},
      totalScore: 0
    }))
  };

  const roundState = balloonPumpRushDefinition.createRoundState({
    room: toRoomSnapshot(room),
    roundId: ROUND_ID,
    seed: 42,
    now
  });

  const snapshot: DemoServerSnapshot = {
    room,
    round: {
      roundId: ROUND_ID,
      gameId: balloonPumpRushDefinition.id,
      status: 'in_round',
      elapsedMs: 0,
      durationMs: DEFAULT_DURATION_MS,
      state: roundState,
      scoreboard: room.scoreboard
    },
    timeline: [
      `screen subscribed to ${eventNames.roomState}`,
      `server booted ${balloonPumpRushDefinition.title} demo room ${ROOM_CODE}`
    ],
    updatedAt: now
  };

  return hydrateSnapshot(snapshot);
}

function mutateSnapshot<TResult>(
  mutator: (snapshot: DemoServerSnapshot, now: number) => TResult,
  now = Date.now()
): TResult & { snapshot: DemoServerSnapshot } {
  const snapshot = hydrateSnapshot(loadSnapshot());
  const result = mutator(snapshot, now);
  return {
    ...result,
    snapshot: hydrateSnapshot(snapshot)
  };
}

function loadSnapshot(): DemoServerSnapshot {
  if (typeof localStorage === 'undefined') {
    return createInitialSnapshot();
  }

  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const created = createInitialSnapshot();
    persistSnapshot(created);
    return created;
  }

  try {
    return JSON.parse(raw) as DemoServerSnapshot;
  } catch {
    const created = createInitialSnapshot();
    persistSnapshot(created);
    return created;
  }
}

function persistSnapshot(snapshot: DemoServerSnapshot): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
}

function hydrateSnapshot(snapshot: DemoServerSnapshot): DemoServerSnapshot {
  const hydrated = structuredClone(snapshot);
  hydrated.round.state.players = hydrated.round.state.players ?? {};
  syncRoundMetadata(hydrated, hydrated.updatedAt);
  return hydrated;
}

function advanceRound(snapshot: DemoServerSnapshot, now: number): void {
  const startedAt = snapshot.round.state.startedAt;
  const lastElapsed = snapshot.round.state.elapsedMs;
  const nextElapsed = Math.max(0, now - startedAt);
  const deltaMs = Math.max(0, nextElapsed - lastElapsed);

  if (deltaMs === 0 || snapshot.round.state.isFinished) {
    syncRoundMetadata(snapshot, now);
    return;
  }

  balloonPumpRushDefinition.tick?.({
    room: toRoomSnapshot(snapshot.room),
    round: snapshot.round.state,
    deltaMs,
    now
  });

  syncRoundMetadata(snapshot, now);
}

function syncRoundMetadata(snapshot: DemoServerSnapshot, now: number): void {
  snapshot.round.state.elapsedMs = Math.min(snapshot.round.state.durationMs, Math.max(0, now - snapshot.round.state.startedAt));
  snapshot.round.elapsedMs = snapshot.round.state.elapsedMs;
  snapshot.round.durationMs = snapshot.round.state.durationMs;
  snapshot.round.status = snapshot.round.state.isFinished ? 'round_result' : 'in_round';
  snapshot.room.status = snapshot.round.state.isFinished ? 'round_result' : 'in_round';
  if (snapshot.room.activeRound) {
    snapshot.room.activeRound.elapsedMs = snapshot.round.state.elapsedMs;
    snapshot.room.activeRound.startedAt = snapshot.round.state.startedAt;
  }

  const rankings = Object.values(snapshot.round.state.players)
    .sort((left, right) => right.score - left.score)
    .map((player, index) => ({ player, placement: index + 1 }));

  snapshot.room.scoreboard = rankings.map(({ player, placement }) => ({
    playerId: player.playerId,
    roundScores: { [snapshot.round.roundId]: player.score },
    totalScore: player.score,
    placement
  }));
  snapshot.round.scoreboard = snapshot.room.scoreboard;

  const leader = rankings[0]?.player.playerId;
  snapshot.round.state.world.leaderPlayerId = leader;
  snapshot.updatedAt = now;
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function toRoomSnapshot(room: RoomStateEvent) {
  return {
    id: room.roomId,
    code: room.roomCode,
    hostConnectionId: 'demo-host',
    hostName: 'Demo Host',
    status: room.status,
    players: room.players,
    gameQueue: room.gameQueue,
    currentRoundIndex: room.currentRoundIndex,
    scoreboard: room.scoreboard,
    settings: {
      roundCount: room.totalRounds,
      gameMode: 'manual' as const,
      allowReconnect: true
    },
    activeRound: room.activeRound,
    createdAt: 0,
    updatedAt: room.activeRound?.startedAt ?? 0
  };
}

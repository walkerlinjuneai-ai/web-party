import type { ControllerLayoutDefinition, RoundRanking, RoundResult, RoomStatus, ScoreboardEntry } from '../domain';

export type ControllerInput =
  | { type: 'tap' }
  | { type: 'move_left_down' }
  | { type: 'move_left_up' }
  | { type: 'move_right_down' }
  | { type: 'move_right_up' };

export interface ControllerInputEvent<TInput = ControllerInput> {
  roundId: string;
  playerId: string;
  seq: number;
  ts: number;
  input: TInput;
}

export interface QueueGamesRequest {
  roomCode?: string;
  gameIds: string[];
}

export interface StartRoundRequest {
  roomCode?: string;
}

export interface RoundStartEvent {
  roundId: string;
  gameId: string;
  seed: number;
  durationMs: number;
  controllerLayout: ControllerLayoutDefinition;
}

export interface RoundStateEvent<TState = Record<string, unknown>> {
  roundId: string;
  gameId: string;
  status: RoomStatus;
  elapsedMs: number;
  durationMs: number;
  state: TState;
  scoreboard: ScoreboardEntry[];
}

export interface RoundFinishEvent {
  roundId: string;
  gameId: string;
  rankings: RoundRanking[];
}

export interface RoundResultEvent extends RoundResult {}

export function createControllerInputEvent<TInput = ControllerInput>(args: {
  roundId: string;
  playerId: string;
  seq: number;
  input: TInput;
  ts?: number;
}): ControllerInputEvent<TInput> {
  return {
    roundId: args.roundId,
    playerId: args.playerId,
    seq: args.seq,
    ts: args.ts ?? Date.now(),
    input: args.input
  };
}

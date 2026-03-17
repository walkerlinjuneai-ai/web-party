import type {
  ControllerInput,
  ControllerLayoutDefinition,
  PlayerPresence,
  RoomSnapshot,
  RoundRanking,
  RoundSummary,
  ScoreboardEntry
} from '@party-pool/shared';

export interface GamePlayerState {
  playerId: string;
  score: number;
}

export interface GameWorldState {
  phase: 'countdown' | 'live' | 'finished';
  remainingMs: number;
}

export interface GameRoundState<
  TPlayerState extends GamePlayerState = GamePlayerState,
  TWorldState extends GameWorldState = GameWorldState
> {
  roundId: string;
  gameId: string;
  seed: number;
  startedAt: number;
  elapsedMs: number;
  durationMs: number;
  players: Record<string, TPlayerState>;
  world: TWorldState;
  isFinished: boolean;
}

export interface GameSetupContext {
  room: RoomSnapshot;
  roundId: string;
  seed: number;
  now: number;
}

export interface GameRuntimeContext<TRoundState = GameRoundState> {
  room: RoomSnapshot;
  round: TRoundState;
  now: number;
  deltaMs: number;
}

export interface GameInputContext<TRoundState = GameRoundState, TInput = ControllerInput> {
  room: RoomSnapshot;
  round: TRoundState;
  player: PlayerPresence;
  input: TInput;
  now: number;
}

export interface GameResultContext<TRoundState = GameRoundState> {
  room: RoomSnapshot;
  round: TRoundState;
  scoreboard: ScoreboardEntry[];
  now: number;
}

export interface GameDefinition<
  TRoundState = GameRoundState,
  TInput = ControllerInput,
  TSummary extends RoundSummary = RoundSummary
> {
  id: string;
  title: string;
  durationMs: number;
  minPlayers: number;
  maxPlayers: number;
  controllerLayout: ControllerLayoutDefinition;
  createRoundState(ctx: GameSetupContext): TRoundState;
  applyInput(ctx: GameInputContext<TRoundState, TInput>): TRoundState | void;
  tick?(ctx: GameRuntimeContext<TRoundState>): TRoundState | void;
  isRoundComplete(ctx: GameRuntimeContext<TRoundState>): boolean;
  buildRankings(ctx: GameResultContext<TRoundState>): RoundRanking[];
  buildSummary(ctx: GameResultContext<TRoundState>): TSummary;
}

export type RoomStatus = 'lobby' | 'starting' | 'in_round' | 'round_result' | 'final_result' | 'closed';

export type GameMode = 'manual' | 'random';
export type ClientRole = 'screen' | 'controller';
export type ControllerRole = 'screen' | 'controller' | 'server';
export type ControllerLayoutType = 'tap' | 'dual-zone';

export type PlayerColor =
  | 'pink'
  | 'blue'
  | 'green'
  | 'yellow'
  | 'purple'
  | 'orange'
  | 'teal'
  | 'red'
  | 'coral'
  | 'sky'
  | 'mint'
  | 'lemon'
  | 'grape'
  | 'slate';

export interface RoomSettings {
  roundCount: number;
  gameMode: GameMode;
  allowReconnect: boolean;
}

export interface PlayerProfile {
  id: string;
  name: string;
  color: PlayerColor;
}

export interface PlayerPresence extends PlayerProfile {
  isConnected: boolean;
  isReady: boolean;
  controllerSessionId?: string;
  reconnectToken?: string;
}

export type PlayerSummary = PlayerPresence;

export interface ScoreboardEntry {
  playerId: string;
  roundScores: Record<string, number>;
  totalScore: number;
  placement?: number;
}

export interface GameQueueItem {
  roundId: string;
  gameId: string;
  order: number;
  seed: number;
}

export interface RoundDescriptor {
  id: string;
  roomId: string;
  index: number;
  gameId: string;
  seed: number;
  durationMs: number;
  startedAt: number;
  finishedAt?: number;
}

export interface ActiveRoundSummary extends RoundDescriptor {
  controllerLayout: ControllerLayoutDefinition;
  elapsedMs: number;
}

export interface Room {
  id: string;
  code: string;
  hostConnectionId: string;
  hostName?: string;
  status: RoomStatus;
  players: PlayerPresence[];
  gameQueue: GameQueueItem[];
  currentRoundIndex: number;
  scoreboard: ScoreboardEntry[];
  settings: RoomSettings;
  activeRound?: ActiveRoundSummary;
  createdAt: number;
  updatedAt: number;
}

export interface RoomSnapshot extends Room {}

export interface RoundRanking {
  playerId: string;
  score: number;
  placement: number;
  totalScore: number;
}

export interface RoundScore {
  playerId: string;
  score: number;
  placement: number;
}

export interface RoundResult {
  roundId: string;
  gameId: string;
  scores?: RoundScore[];
  rankings: RoundRanking[];
  summary?: string;
}

export interface RoundSummary {
  roundId: string;
  gameId: string;
  durationMs: number;
  rankings: RoundRanking[];
  finishedAt: number;
}

export interface ControllerLayoutDefinition {
  type: ControllerLayoutType;
  label: string;
  hint?: string;
  zones?: Array<{
    id: string;
    label: string;
    action: string;
  }>;
}

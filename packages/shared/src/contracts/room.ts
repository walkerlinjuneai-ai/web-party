import type { ActiveRoundSummary, GameMode, PlayerColor, PlayerPresence, RoomSettings, RoomSnapshot, RoomStatus, ScoreboardEntry } from '../domain';

export interface RoomCreateRequest {
  hostName?: string;
  roomCode?: string;
  settings?: Partial<Pick<RoomSettings, 'roundCount' | 'gameMode' | 'allowReconnect'>>;
}

export interface RoomCreatedEvent {
  roomId: string;
  roomCode: string;
  joinUrl: string;
}

export interface RoomJoinRequest {
  roomCode: string;
  playerName: string;
  color: PlayerColor;
  reconnectToken?: string;
}

export interface RoomJoinedEvent {
  roomId: string;
  playerId: string;
  reconnectToken: string;
  resumed?: boolean;
  player: {
    id: string;
    name: string;
    color: PlayerColor;
    isReady?: boolean;
  };
}

export interface PlayerReadyRequest {
  roomCode?: string;
  ready: boolean;
}

export interface RoomStateEvent {
  roomId: string;
  roomCode: string;
  status: RoomStatus;
  players: PlayerPresence[];
  currentRoundIndex: number;
  totalRounds: number;
  gameQueue: RoomSnapshot['gameQueue'];
  activeRound?: ActiveRoundSummary;
  scoreboard: ScoreboardEntry[];
}

export interface MatchFinalResultEvent {
  roomId: string;
  rankings: Array<{
    playerId: string;
    playerName: string;
    totalScore: number;
    placement: number;
  }>;
}

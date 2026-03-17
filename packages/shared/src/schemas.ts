import type { ControllerInput, RoomCreateRequest, RoomJoinRequest } from './contracts.js';
import type { GameMode, PlayerColor, RoomStatus } from './domain.js';

const playerColors = new Set<PlayerColor>([
  'pink',
  'blue',
  'green',
  'yellow',
  'purple',
  'orange',
  'teal',
  'red',
  'coral',
  'sky',
  'mint',
  'lemon',
  'grape',
  'slate'
]);

const roomStatuses = new Set<RoomStatus>(['lobby', 'starting', 'in_round', 'round_result', 'final_result', 'closed']);
const gameModes = new Set<GameMode>(['manual', 'random']);

export function isPlayerColor(value: unknown): value is PlayerColor {
  return typeof value === 'string' && playerColors.has(value as PlayerColor);
}

export function isRoomStatus(value: unknown): value is RoomStatus {
  return typeof value === 'string' && roomStatuses.has(value as RoomStatus);
}

export function isGameMode(value: unknown): value is GameMode {
  return typeof value === 'string' && gameModes.has(value as GameMode);
}

export function isRoomCreateRequest(value: unknown): value is RoomCreateRequest {
  if (!value || typeof value !== 'object') return false;
  const draft = value as RoomCreateRequest;
  return draft.settings?.gameMode === undefined || isGameMode(draft.settings.gameMode);
}

export function isRoomJoinRequest(value: unknown): value is RoomJoinRequest {
  if (!value || typeof value !== 'object') return false;
  const draft = value as RoomJoinRequest;
  return typeof draft.roomCode === 'string' && typeof draft.playerName === 'string' && isPlayerColor(draft.color);
}

export function isControllerInput(value: unknown): value is ControllerInput {
  if (!value || typeof value !== 'object') return false;
  const type = (value as ControllerInput).type;
  return ['tap', 'move_left_down', 'move_left_up', 'move_right_down', 'move_right_up'].includes(type);
}

import type {
  ControllerInputEvent,
  MatchFinalResultEvent,
  PlayerReadyRequest,
  QueueGamesRequest,
  RoomCreateRequest,
  RoomCreatedEvent,
  RoomJoinRequest,
  RoomJoinedEvent,
  RoomStateEvent,
  RoundFinishEvent,
  RoundResultEvent,
  RoundStartEvent,
  RoundStateEvent,
  StartRoundRequest
} from '../contracts.js';
import type { ClientRole } from '../domain.js';

export const eventNames = {
  roomCreate: 'room:create',
  roomCreated: 'room:created',
  roomJoin: 'room:join',
  roomJoined: 'room:joined',
  roomWatch: 'room:watch',
  roomWatched: 'room:watched',
  roomState: 'room:state',
  playerReady: 'player:ready',
  gameQueue: 'game:queue',
  roundStart: 'round:start',
  roundState: 'round:state',
  controllerInput: 'controller:input',
  roundFinish: 'round:finish',
  roundResult: 'round:result',
  matchFinalResult: 'match:final-result',
  transportError: 'transport:error'
} as const;

export type EventName = (typeof eventNames)[keyof typeof eventNames];

export interface RoomWatchRequest {
  roomCode: string;
  role: Extract<ClientRole, 'screen' | 'controller'>;
}

export interface RoomWatchedEvent {
  roomId: string;
  roomCode: string;
  role: Extract<ClientRole, 'screen' | 'controller'>;
}

export interface TransportErrorEvent {
  message: string;
  code?: 'ROOM_NOT_FOUND' | 'NO_ACTIVE_ROUND' | 'BAD_REQUEST' | 'INTERNAL_ERROR';
}

export interface EventPayloadMap {
  'room:create': RoomCreateRequest;
  'room:created': RoomCreatedEvent;
  'room:join': RoomJoinRequest;
  'room:joined': RoomJoinedEvent;
  'room:watch': RoomWatchRequest;
  'room:watched': RoomWatchedEvent;
  'room:state': RoomStateEvent;
  'player:ready': PlayerReadyRequest;
  'game:queue': QueueGamesRequest;
  'round:start': StartRoundRequest | RoundStartEvent;
  'round:state': RoundStateEvent<any>;
  'controller:input': ControllerInputEvent;
  'round:finish': RoundFinishEvent;
  'round:result': RoundResultEvent;
  'match:final-result': MatchFinalResultEvent;
  'transport:error': TransportErrorEvent;
}

export interface RealtimeClientToServerEvents {
  [eventNames.roomCreate]: (payload: RoomCreateRequest) => void;
  [eventNames.roomWatch]: (payload: RoomWatchRequest) => void;
  [eventNames.roomJoin]: (payload: RoomJoinRequest) => void;
  [eventNames.playerReady]: (payload: PlayerReadyRequest) => void;
  [eventNames.gameQueue]: (payload: QueueGamesRequest) => void;
  [eventNames.roundStart]: (payload: StartRoundRequest) => void;
  [eventNames.controllerInput]: (payload: ControllerInputEvent) => void;
}

export interface RealtimeServerToClientEvents {
  [eventNames.roomCreated]: (payload: RoomCreatedEvent) => void;
  [eventNames.roomWatched]: (payload: RoomWatchedEvent) => void;
  [eventNames.roomJoined]: (payload: RoomJoinedEvent) => void;
  [eventNames.roomState]: (payload: RoomStateEvent) => void;
  [eventNames.roundStart]: (payload: RoundStartEvent) => void;
  [eventNames.roundState]: (payload: RoundStateEvent<any>) => void;
  [eventNames.roundFinish]: (payload: RoundFinishEvent) => void;
  [eventNames.roundResult]: (payload: RoundResultEvent) => void;
  [eventNames.matchFinalResult]: (payload: MatchFinalResultEvent) => void;
  [eventNames.transportError]: (payload: TransportErrorEvent) => void;
}

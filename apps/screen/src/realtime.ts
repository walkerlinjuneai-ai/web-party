import { useEffect, useMemo, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { balloonPumpRushDefinition, dodgeDropDefinition, type BalloonPumpRushRoundState, type DodgeDropRoundState } from '@party-pool/game-core';
import {
  eventNames,
  type MatchFinalResultEvent,
  type RealtimeClientToServerEvents,
  type RealtimeServerToClientEvents,
  type RoomCreatedEvent,
  type RoomStateEvent,
  type RoundResultEvent,
  type RoundStateEvent,
  type TransportErrorEvent
} from '@party-pool/shared';

const DEFAULT_SERVER_URL = (import.meta.env.VITE_PARTY_POOL_SERVER_URL as string | undefined) ?? 'http://localhost:4100';
const DEFAULT_ROOM_CODE = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('room')?.toUpperCase() || 'PP88' : 'PP88';

const DEFAULT_ROOM_STATE: RoomStateEvent = {
  roomId: 'pending-room',
  roomCode: DEFAULT_ROOM_CODE,
  status: 'lobby',
  players: [],
  currentRoundIndex: 0,
  totalRounds: 2,
  gameQueue: [],
  scoreboard: []
};

export function useScreenRealtimeState() {
  const [status, setStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const [roomCodeDraft, setRoomCodeDraft] = useState(DEFAULT_ROOM_CODE);
  const [room, setRoom] = useState<RoomStateEvent>(DEFAULT_ROOM_STATE);
  const [round, setRound] = useState<RoundStateEvent | null>(null);
  const [timeline, setTimeline] = useState<string[]>(['awaiting realtime snapshot']);
  const [error, setError] = useState<string | null>(null);
  const [roundResult, setRoundResult] = useState<RoundResultEvent | null>(null);
  const [finalResult, setFinalResult] = useState<MatchFinalResultEvent | null>(null);
  const [selectedGames, setSelectedGames] = useState<string[]>([balloonPumpRushDefinition.id, dodgeDropDefinition.id]);
  const socket = useMemo<Socket<RealtimeServerToClientEvents, RealtimeClientToServerEvents>>(
    () => io(DEFAULT_SERVER_URL, { transports: ['websocket'], autoConnect: true }),
    []
  );

  useEffect(() => {
    const onConnect = () => {
      setStatus('connected');
      socket.emit(eventNames.roomWatch, { roomCode: roomCodeDraft, role: 'screen' });
    };
    const onDisconnect = () => setStatus('disconnected');
    const onRoomCreated = (next: RoomCreatedEvent) => {
      setRoomCodeDraft(next.roomCode);
      setTimeline((current) => [`created room ${next.roomCode}`, ...current].slice(0, 10));
      socket.emit(eventNames.roomWatch, { roomCode: next.roomCode, role: 'screen' });
    };
    const onRoomState = (next: RoomStateEvent) => {
      setRoom(next);
      setTimeline((current) => [`${eventNames.roomState} ${next.roomCode} status=${next.status}`, ...current].slice(0, 10));
    };
    const onRoundState = (next: RoundStateEvent) => {
      setRound(next);
      setTimeline((current) => [`${eventNames.roundState} ${next.gameId} elapsed=${next.elapsedMs}`, ...current].slice(0, 10));
      if (next.status === 'in_round') {
        setRoundResult(null);
        setFinalResult(null);
      }
    };
    const onRoundResult = (next: RoundResultEvent) => {
      setRoundResult(next);
      setTimeline((current) => [`round result ${next.gameId}`, ...current].slice(0, 10));
    };
    const onFinalResult = (next: MatchFinalResultEvent) => {
      setFinalResult(next);
      setTimeline((current) => ['final result received', ...current].slice(0, 10));
    };
    const onTransportError = (next: TransportErrorEvent) => setError(next.message);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on(eventNames.roomCreated, onRoomCreated);
    socket.on(eventNames.roomState, onRoomState);
    socket.on(eventNames.roundState, onRoundState);
    socket.on(eventNames.roundResult, onRoundResult);
    socket.on(eventNames.matchFinalResult, onFinalResult);
    socket.on(eventNames.transportError, onTransportError);

    if (socket.connected) onConnect();

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off(eventNames.roomCreated, onRoomCreated);
      socket.off(eventNames.roomState, onRoomState);
      socket.off(eventNames.roundState, onRoundState);
      socket.off(eventNames.roundResult, onRoundResult);
      socket.off(eventNames.matchFinalResult, onFinalResult);
      socket.off(eventNames.transportError, onTransportError);
      socket.close();
    };
  }, [socket, roomCodeDraft]);

  const activeGameTitle = room.activeRound?.gameId === dodgeDropDefinition.id || round?.gameId === dodgeDropDefinition.id ? dodgeDropDefinition.title : balloonPumpRushDefinition.title;

  return {
    mode: 'realtime' as const,
    status,
    roomCodeDraft,
    setRoomCodeDraft,
    room,
    round,
    timeline,
    error,
    roundResult,
    finalResult,
    selectedGames,
    setSelectedGames,
    activeGameTitle,
    createDemoRoom() {
      setError(null);
      socket.emit(eventNames.roomCreate, { roomCode: roomCodeDraft, hostName: 'Screen Host', settings: { roundCount: selectedGames.length || 2, allowReconnect: true } });
    },
    watchRoom() {
      setError(null);
      socket.emit(eventNames.roomWatch, { roomCode: roomCodeDraft, role: 'screen' });
    },
    queueSelectedGames() {
      setError(null);
      socket.emit(eventNames.gameQueue, { roomCode: room.roomCode || roomCodeDraft, gameIds: selectedGames });
    },
    startOrNextRound() {
      setError(null);
      socket.emit(eventNames.roundStart, { roomCode: room.roomCode || roomCodeDraft });
    }
  };
}

export type ScreenRealtimeRound = RoundStateEvent<BalloonPumpRushRoundState | DodgeDropRoundState> | null;

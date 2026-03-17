import { useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { balloonPumpRushDefinition, dodgeDropDefinition } from '@party-pool/game-core';
import {
  createControllerInputEvent,
  eventNames,
  type MatchFinalResultEvent,
  type PlayerColor,
  type RealtimeClientToServerEvents,
  type RealtimeServerToClientEvents,
  type RoomJoinRequest,
  type RoomJoinedEvent,
  type RoomStateEvent,
  type RoundResultEvent,
  type RoundStateEvent,
  type TransportErrorEvent
} from '@party-pool/shared';

export interface ControllerRealtimeJoinDraft extends RoomJoinRequest {}

export interface ControllerRealtimeSnapshot {
  room: RoomStateEvent;
  round: RoundStateEvent | null;
  lastInputEvent?: ReturnType<typeof createControllerInputEvent>;
}

export interface ControllerRealtimeRuntime {
  mode: 'realtime';
  status: 'connecting' | 'connected' | 'disconnected';
  joinDraft: ControllerRealtimeJoinDraft;
  setJoinDraft(next: ControllerRealtimeJoinDraft): void;
  snapshot: ControllerRealtimeSnapshot;
  joinedPlayer: RoomJoinedEvent['player'] | null;
  latestPlayerState: Record<string, unknown> | null;
  error: string | null;
  clearError(): void;
  roomCode: string;
  readyPlayers: number;
  controllerLabel: string;
  controllerHint: string;
  currentGameTitle: string;
  layoutType: 'tap' | 'dual-zone';
  primaryActionLabel: string;
  secondaryActionLabel: string;
  isReady: boolean;
  canSendInput: boolean;
  hasJoined: boolean;
  roundResult: RoundResultEvent | null;
  finalResult: MatchFinalResultEvent | null;
  payloadPath: string[];
  joinRoom(): void;
  setReady(next: boolean): void;
  sendInput(direction?: 'left' | 'right'): void;
  sendInputRelease(direction: 'left' | 'right'): void;
  reset(): void;
}

const DEFAULT_SERVER_URL = (import.meta.env.VITE_PARTY_POOL_SERVER_URL as string | undefined) ?? 'http://localhost:4100';
const STORAGE_KEY = 'party-pool/controller-session';
const DEFAULT_ROOM_STATE: RoomStateEvent = {
  roomId: 'pending-room',
  roomCode: 'PP88',
  status: 'lobby',
  players: [],
  currentRoundIndex: 0,
  totalRounds: 2,
  gameQueue: [],
  scoreboard: []
};

function getStoredSession(): { roomCode: string; playerId: string; reconnectToken: string; playerName: string; color: PlayerColor } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as { roomCode: string; playerId: string; reconnectToken: string; playerName: string; color: PlayerColor };
  } catch {
    return null;
  }
}

function persistSession(session: { roomCode: string; playerId: string; reconnectToken: string; playerName: string; color: PlayerColor } | null): void {
  if (typeof window === 'undefined') return;
  if (!session) {
    window.localStorage.removeItem(STORAGE_KEY);
    return;
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function useControllerRealtimeState(): ControllerRealtimeRuntime {
  const restored = getStoredSession();
  const [joinDraft, setJoinDraft] = useState<ControllerRealtimeJoinDraft>({
    roomCode: restored?.roomCode ?? 'PP88',
    playerName: restored?.playerName ?? 'Guest Pump',
    color: restored?.color ?? ('mint' as PlayerColor),
    reconnectToken: restored?.reconnectToken
  });
  const [room, setRoom] = useState<RoomStateEvent>(DEFAULT_ROOM_STATE);
  const [round, setRound] = useState<RoundStateEvent | null>(null);
  const [joinedPlayer, setJoinedPlayer] = useState<RoomJoinedEvent['player'] | null>(null);
  const [status, setStatus] = useState<ControllerRealtimeRuntime['status']>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [lastInputEvent, setLastInputEvent] = useState<ReturnType<typeof createControllerInputEvent> | undefined>(undefined);
  const [roundResult, setRoundResult] = useState<RoundResultEvent | null>(null);
  const [finalResult, setFinalResult] = useState<MatchFinalResultEvent | null>(null);
  const seqRef = useRef(0);
  const resumeAttemptedRef = useRef(false);
  const socket = useMemo<Socket<RealtimeServerToClientEvents, RealtimeClientToServerEvents>>(
    () => io(DEFAULT_SERVER_URL, { transports: ['websocket'], autoConnect: true }),
    []
  );

  useEffect(() => {
    const onConnect = () => {
      setStatus('connected');
      socket.emit(eventNames.roomWatch, { roomCode: joinDraft.roomCode, role: 'controller' });
      const session = getStoredSession();
      if (!resumeAttemptedRef.current && session?.reconnectToken && session.roomCode === joinDraft.roomCode) {
        resumeAttemptedRef.current = true;
        socket.emit(eventNames.roomJoin, {
          roomCode: session.roomCode,
          playerName: session.playerName,
          color: session.color,
          reconnectToken: session.reconnectToken
        });
      }
    };
    const onDisconnect = () => setStatus('disconnected');
    const onRoomState = (next: RoomStateEvent) => setRoom(next);
    const onRoundState = (next: RoundStateEvent) => {
      setRound(next);
      if (next.status === 'in_round') {
        setRoundResult(null);
        setFinalResult(null);
      }
    };
    const onRoomJoined = (next: RoomJoinedEvent) => {
      setJoinedPlayer(next.player);
      setError(null);
      const session = {
        roomCode: joinDraft.roomCode,
        playerId: next.playerId,
        reconnectToken: next.reconnectToken,
        playerName: next.player.name,
        color: next.player.color
      };
      persistSession(session);
      setJoinDraft((current) => ({ ...current, reconnectToken: next.reconnectToken }));
    };
    const onRoundResult = (next: RoundResultEvent) => setRoundResult(next);
    const onFinalResult = (next: MatchFinalResultEvent) => setFinalResult(next);
    const onTransportError = (next: TransportErrorEvent) => setError(next.message);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on(eventNames.roomState, onRoomState);
    socket.on(eventNames.roundState, onRoundState);
    socket.on(eventNames.roomJoined, onRoomJoined);
    socket.on(eventNames.roundResult, onRoundResult);
    socket.on(eventNames.matchFinalResult, onFinalResult);
    socket.on(eventNames.transportError, onTransportError);

    if (socket.connected) onConnect();

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off(eventNames.roomState, onRoomState);
      socket.off(eventNames.roundState, onRoundState);
      socket.off(eventNames.roomJoined, onRoomJoined);
      socket.off(eventNames.roundResult, onRoundResult);
      socket.off(eventNames.matchFinalResult, onFinalResult);
      socket.off(eventNames.transportError, onTransportError);
      socket.close();
    };
  }, [socket, joinDraft.roomCode]);

  const currentJoinedPlayer = useMemo(
    () => room.players.find((player) => player.id === joinedPlayer?.id) ?? null,
    [room.players, joinedPlayer?.id]
  );
  const latestPlayerState = currentJoinedPlayer && round ? (round.state as { players?: Record<string, Record<string, unknown>> }).players?.[currentJoinedPlayer.id] ?? null : null;
  const activeLayout = room.activeRound?.controllerLayout ?? (round?.gameId === dodgeDropDefinition.id ? dodgeDropDefinition.controllerLayout : balloonPumpRushDefinition.controllerLayout);
  const currentGameTitle = room.activeRound?.gameId === dodgeDropDefinition.id || round?.gameId === dodgeDropDefinition.id ? dodgeDropDefinition.title : balloonPumpRushDefinition.title;
  const canSendInput = Boolean(currentJoinedPlayer && round && room.status === 'in_round' && currentJoinedPlayer.isReady);

  return {
    mode: 'realtime',
    status,
    joinDraft,
    setJoinDraft(next) {
      resumeAttemptedRef.current = false;
      setJoinDraft(next);
    },
    snapshot: { room, round, lastInputEvent },
    joinedPlayer: currentJoinedPlayer ? { id: currentJoinedPlayer.id, name: currentJoinedPlayer.name, color: currentJoinedPlayer.color, isReady: currentJoinedPlayer.isReady } : joinedPlayer,
    latestPlayerState,
    error,
    clearError: () => setError(null),
    roomCode: room.roomCode || joinDraft.roomCode,
    readyPlayers: room.players.filter((player) => player.isReady).length,
    controllerLabel: activeLayout.label,
    controllerHint: activeLayout.hint ?? '',
    currentGameTitle,
    layoutType: activeLayout.type,
    primaryActionLabel: activeLayout.type === 'dual-zone' ? 'Left' : activeLayout.label,
    secondaryActionLabel: 'Right',
    isReady: Boolean(currentJoinedPlayer?.isReady),
    canSendInput,
    hasJoined: Boolean(currentJoinedPlayer),
    roundResult,
    finalResult,
    payloadPath: [
      '1. controller identity persists in localStorage',
      `2. emit ${eventNames.roomJoin}/${eventNames.playerReady}/${eventNames.controllerInput}`,
      '3. Socket.IO server resumes player by reconnect token when available',
      `4. screen + controller receive ${eventNames.roomState}/${eventNames.roundState}/${eventNames.roundResult}`
    ],
    joinRoom() {
      socket.emit(eventNames.roomJoin, joinDraft);
    },
    setReady(next: boolean) {
      socket.emit(eventNames.playerReady, { roomCode: room.roomCode || joinDraft.roomCode, ready: next });
    },
    sendInput(direction) {
      if (!currentJoinedPlayer || !round) {
        setError('Join the realtime room first.');
        return;
      }
      const input = activeLayout.type === 'dual-zone'
        ? { type: direction === 'right' ? 'move_right_down' as const : 'move_left_down' as const }
        : { type: 'tap' as const };
      seqRef.current += 1;
      const event = createControllerInputEvent({
        roundId: round.roundId,
        playerId: currentJoinedPlayer.id,
        seq: seqRef.current,
        input,
        ts: Date.now()
      });
      setLastInputEvent(event);
      socket.emit(eventNames.controllerInput, event);
    },
    sendInputRelease(direction) {
      if (!currentJoinedPlayer || !round || activeLayout.type !== 'dual-zone') return;
      seqRef.current += 1;
      const event = createControllerInputEvent({
        roundId: round.roundId,
        playerId: currentJoinedPlayer.id,
        seq: seqRef.current,
        input: { type: direction === 'right' ? 'move_right_up' as const : 'move_left_up' as const },
        ts: Date.now()
      });
      setLastInputEvent(event);
      socket.emit(eventNames.controllerInput, event);
    },
    reset() {
      persistSession(null);
      resumeAttemptedRef.current = false;
      seqRef.current = 0;
      setJoinDraft({ roomCode: 'PP88', playerName: 'Guest Pump', color: 'mint' as PlayerColor });
      setJoinedPlayer(null);
      setError(null);
      setLastInputEvent(undefined);
      setRound(null);
      setRoundResult(null);
      setFinalResult(null);
      socket.emit(eventNames.roomWatch, { roomCode: 'PP88', role: 'controller' });
    }
  };
}

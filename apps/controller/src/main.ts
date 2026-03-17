import { useEffect, useMemo, useState } from 'react';
import { createDemoRuntime, type DemoJoinDraft, type DemoServerSnapshot } from '@party-pool/demo-runtime';
import { balloonPumpRushDefinition } from '@party-pool/game-core';
import { eventNames, type PlayerColor } from '@party-pool/shared';
import { useControllerRealtimeState } from './realtime';

export const controllerRuntime = createDemoRuntime();
export type ControllerRuntimeMode = 'demo' | 'realtime';

export const controllerColors: PlayerColor[] = ['pink', 'sky', 'mint', 'yellow', 'orange', 'purple', 'grape', 'slate'];

export const defaultJoinDraft: DemoJoinDraft = {
  roomCode: 'PP88',
  playerName: 'Guest Pump',
  color: 'mint'
};

export function resolveControllerRuntimeMode(): ControllerRuntimeMode {
  const queryMode = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('mode') : null;
  const envMode = (import.meta.env.VITE_PARTY_POOL_RUNTIME_MODE as string | undefined) ?? 'demo';
  return queryMode === 'realtime' || envMode === 'realtime' ? 'realtime' : 'demo';
}

export function useControllerAppState() {
  const mode = resolveControllerRuntimeMode();
  const demoState = useControllerDemoState();
  const realtimeState = useControllerRealtimeState();
  return mode === 'realtime' ? realtimeState : demoState;
}

export function useControllerDemoState() {
  const [joinDraft, setJoinDraft] = useState<DemoJoinDraft>(defaultJoinDraft);
  const [snapshot, setSnapshot] = useState<DemoServerSnapshot>(() => controllerRuntime.getSnapshot());
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => controllerRuntime.subscribe(setSnapshot), []);

  const joinedPlayer = useMemo(() => snapshot.room.players.find((player) => player.id === playerId) ?? null, [playerId, snapshot.room.players]);
  const latestPlayerState = joinedPlayer ? snapshot.round.state.players[joinedPlayer.id] : undefined;

  return {
    mode: 'demo' as const,
    status: 'connected' as const,
    joinDraft,
    setJoinDraft,
    snapshot: { room: snapshot.room, round: snapshot.round, lastInputEvent: snapshot.lastInputEvent },
    joinedPlayer,
    latestPlayerState,
    error,
    clearError: () => setError(null),
    roomCode: snapshot.room.roomCode,
    readyPlayers: snapshot.room.players.filter((player) => player.isReady).length,
    controllerLabel: balloonPumpRushDefinition.controllerLayout.label,
    controllerHint: balloonPumpRushDefinition.controllerLayout.hint ?? '',
    currentGameTitle: balloonPumpRushDefinition.title,
    layoutType: balloonPumpRushDefinition.controllerLayout.type,
    primaryActionLabel: balloonPumpRushDefinition.controllerLayout.label,
    secondaryActionLabel: 'Right',
    isReady: true,
    canSendInput: Boolean(joinedPlayer),
    hasJoined: Boolean(joinedPlayer),
    roundResult: null,
    finalResult: null,
    payloadPath: [
      '1. tap UI click',
      `2. build ${eventNames.controllerInput} payload`,
      '3. local demo server applies Balloon Pump Rush round engine',
      `4. persist ${eventNames.roundState} for screen sync`
    ],
    joinRoom() {
      try {
        const result = controllerRuntime.join(joinDraft);
        setPlayerId(result.joined.playerId);
        setError(null);
      } catch (nextError) {
        setError(nextError instanceof Error ? nextError.message : 'Unable to join demo room.');
      }
    },
    setReady() {
      setError('Demo mode keeps players ready automatically. Use ?mode=realtime for full MVP flow.');
    },
    sendInput() {
      if (!playerId) {
        setError('Join the demo room first.');
        return;
      }
      try {
        controllerRuntime.tap(playerId);
        setError(null);
      } catch (nextError) {
        setError(nextError instanceof Error ? nextError.message : 'Unable to send tap.');
      }
    },
    sendInputRelease() {},
    reset() {
      controllerRuntime.reset();
      setPlayerId(null);
      setJoinDraft(defaultJoinDraft);
      setError(null);
    }
  };
}

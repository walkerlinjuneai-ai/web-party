import { useEffect, useMemo, useState } from 'react';
import { createDemoRuntime, type DemoServerSnapshot } from '@party-pool/demo-runtime';
import { balloonPumpRushDefinition } from '@party-pool/game-core';
import { useScreenRealtimeState } from './realtime';
import { buildScreenPlayers } from './view-model';

export const screenRuntime = createDemoRuntime();
export type ScreenRuntimeMode = 'demo' | 'realtime';

export function resolveScreenRuntimeMode(): ScreenRuntimeMode {
  const queryMode = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('mode') : null;
  const envMode = (import.meta.env.VITE_PARTY_POOL_RUNTIME_MODE as string | undefined) ?? 'demo';
  return queryMode === 'realtime' || envMode === 'realtime' ? 'realtime' : 'demo';
}

export function useScreenAppState() {
  const mode = resolveScreenRuntimeMode();
  const demoState = useScreenDemoState();
  const realtimeState = useScreenRealtimeState();
  return mode === 'realtime' ? realtimeState : demoState;
}

export function useScreenDemoState() {
  const [snapshot, setSnapshot] = useState<DemoServerSnapshot>(() => screenRuntime.getSnapshot());

  useEffect(() => screenRuntime.subscribe(setSnapshot), []);
  useEffect(() => {
    const timer = window.setInterval(() => {
      setSnapshot(screenRuntime.tick());
    }, 500);
    return () => window.clearInterval(timer);
  }, []);

  const players = useMemo(() => buildScreenPlayers(snapshot.room, snapshot.round as unknown as ReturnType<typeof useScreenRealtimeState>['round']), [snapshot]);

  return {
    mode: 'demo' as const,
    status: 'connected' as const,
    roomCodeDraft: snapshot.room.roomCode,
    setRoomCodeDraft() {},
    room: snapshot.room,
    round: snapshot.round,
    timeline: snapshot.timeline,
    error: null,
    roundResult: null,
    finalResult: null,
    selectedGames: [balloonPumpRushDefinition.id],
    setSelectedGames() {},
    activeGameTitle: balloonPumpRushDefinition.title,
    players,
    createDemoRoom() {},
    watchRoom() {},
    queueSelectedGames() {},
    startOrNextRound() {}
  };
}

export { buildScreenPlayers } from './view-model';
export type { ScreenPlayerViewModel } from './view-model';

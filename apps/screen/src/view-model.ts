import { dodgeDropDefinition, type BalloonPumpRushRoundState, type DodgeDropRoundState } from '@party-pool/game-core';
import type { RoomStateEvent, RoundStateEvent } from '@party-pool/shared';

export interface ScreenPlayerViewModel {
  id: string;
  name: string;
  color: string;
  score: number;
  placement: number;
  isLeader: boolean;
  balloonSize?: number;
  pumpCount?: number;
  progressPct?: number;
  x?: number;
  alive?: boolean;
  surviveMs?: number;
}

export function buildScreenPlayers(room: Pick<RoomStateEvent, 'players' | 'scoreboard'>, round: RoundStateEvent | null): ScreenPlayerViewModel[] {
  return room.players
    .map((player) => {
      const scoreboardEntry = room.scoreboard.find((entry) => entry.playerId === player.id);
      const placement = scoreboardEntry?.placement ?? 99;

      if (round?.gameId === dodgeDropDefinition.id) {
        const roundState = round.state as unknown as DodgeDropRoundState;
        const roundPlayer = roundState.players[player.id];
        return {
          id: player.id,
          name: player.name,
          color: player.color,
          score: Number(roundPlayer?.score ?? scoreboardEntry?.totalScore ?? 0),
          placement,
          isLeader: roundState.world.leaderPlayerId === player.id,
          x: roundPlayer?.x ?? 50,
          alive: roundPlayer?.alive ?? true,
          surviveMs: roundPlayer?.surviveMs ?? 0
        };
      }

      const roundState = round?.state as BalloonPumpRushRoundState | undefined;
      const roundPlayer = roundState?.players?.[player.id] ?? {
        playerId: player.id,
        score: 0,
        pumpCount: 0,
        balloonSize: 1
      };
      const target = roundState?.world?.targetBalloonSize || 3.5;
      return {
        id: player.id,
        name: player.name,
        color: player.color,
        score: roundPlayer.score,
        placement,
        isLeader: roundState?.world?.leaderPlayerId === player.id,
        balloonSize: roundPlayer.balloonSize,
        pumpCount: roundPlayer.pumpCount,
        progressPct: Math.min(100, (roundPlayer.balloonSize / target) * 100)
      };
    })
    .sort((left, right) => left.placement - right.placement);
}

import type { GameDefinition, GameRoundState } from '../plugin.js';

export interface SampleTapRacePlayerState {
  playerId: string;
  score: number;
  taps: number;
}

export type SampleTapRaceRoundState = GameRoundState<SampleTapRacePlayerState>;

export const sampleTapRaceDefinition: GameDefinition<SampleTapRaceRoundState> = {
  id: 'sample-tap-race',
  title: 'Sample Tap Race',
  durationMs: 10000,
  minPlayers: 1,
  maxPlayers: 8,
  controllerLayout: {
    type: 'tap',
    label: 'Tap!'
  },
  createRoundState({ room, roundId, seed, now }) {
    return {
      roundId,
      gameId: 'sample-tap-race',
      seed,
      startedAt: now,
      elapsedMs: 0,
      durationMs: 10000,
      isFinished: false,
      players: Object.fromEntries(
        room.players.map((player) => [
          player.id,
          {
            playerId: player.id,
            score: 0,
            taps: 0
          }
        ])
      ),
      world: {
        phase: 'live',
        remainingMs: 10000
      }
    };
  },
  applyInput({ round, player, input }) {
    if (input.type !== 'tap') return;
    const playerState = round.players[player.id];
    if (!playerState) return;
    playerState.taps += 1;
    playerState.score = playerState.taps;
    return round;
  },
  tick({ round, deltaMs }) {
    round.world.remainingMs = Math.max(0, round.world.remainingMs - deltaMs);
    round.isFinished = round.world.remainingMs === 0;
    if (round.isFinished) {
      round.world.phase = 'finished';
    }
    return round;
  },
  isRoundComplete({ round }) {
    return round.world.remainingMs <= 0;
  },
  buildRankings({ round, scoreboard }) {
    return Object.values(round.players)
      .sort((left, right) => right.score - left.score)
      .map((playerState, index) => ({
        playerId: playerState.playerId,
        score: playerState.score,
        placement: index + 1,
        totalScore: (scoreboard.find((entry) => entry.playerId === playerState.playerId)?.totalScore ?? 0) + playerState.score
      }));
  },
  buildSummary({ round, scoreboard, now }) {
    return {
      roundId: round.roundId,
      gameId: round.gameId,
      durationMs: round.durationMs,
      rankings: Object.values(round.players)
        .sort((left, right) => right.score - left.score)
        .map((playerState, index) => ({
          playerId: playerState.playerId,
          score: playerState.score,
          placement: index + 1,
          totalScore: (scoreboard.find((entry) => entry.playerId === playerState.playerId)?.totalScore ?? 0) + playerState.score
        })),
      finishedAt: now
    };
  }
};

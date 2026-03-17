import type { RoundRanking, RoundSummary, ScoreboardEntry } from '@party-pool/shared';
import type { GameDefinition, GameRoundState } from './plugin.js';

function withRunningClock(round: GameRoundState, deltaMs: number): void {
  round.world.remainingMs = Math.max(0, round.world.remainingMs - deltaMs);
  if (round.world.remainingMs === 0) {
    round.world.phase = 'finished';
    round.isFinished = true;
  }
}

function rankByScore(round: GameRoundState, scoreboard: ScoreboardEntry[]): RoundRanking[] {
  const current = Object.values(round.players as Record<string, { playerId: string; score: number }>);
  return current
    .sort((left, right) => right.score - left.score)
    .map((playerState, index) => ({
      playerId: playerState.playerId,
      score: playerState.score,
      placement: index + 1,
      totalScore: (scoreboard.find((entry) => entry.playerId === playerState.playerId)?.totalScore ?? 0) + playerState.score
    }));
}

function buildSummary(round: GameRoundState, durationMs: number, rankings: RoundRanking[], now: number): RoundSummary {
  return {
    roundId: round.roundId,
    gameId: round.gameId,
    durationMs,
    rankings,
    finishedAt: now
  };
}

export interface BalloonPumpRushPlayerState {
  playerId: string;
  score: number;
  pumpCount: number;
  balloonSize: number;
}

export interface BalloonPumpRushWorldState {
  phase: 'live' | 'finished';
  remainingMs: number;
  leaderPlayerId?: string;
  targetBalloonSize: number;
}

export type BalloonPumpRushRoundState = GameRoundState<BalloonPumpRushPlayerState, BalloonPumpRushWorldState>;

function asBalloonRoundState(round: BalloonPumpRushRoundState): BalloonPumpRushRoundState {
  const leader = Object.values(round.players).sort((left, right) => right.balloonSize - left.balloonSize)[0];
  round.world.leaderPlayerId = leader?.playerId;
  return round;
}

export const balloonPumpRushDefinition: GameDefinition<BalloonPumpRushRoundState> = {
  id: 'balloon-pump-rush',
  title: 'Balloon Pump Rush',
  durationMs: 12000,
  minPlayers: 2,
  maxPlayers: 8,
  controllerLayout: {
    type: 'tap',
    label: 'Pump!',
    hint: '瘋狂點擊幫浦，把氣球打到最大。'
  },
  createRoundState({ room, roundId, seed, now }) {
    return {
      roundId,
      gameId: 'balloon-pump-rush',
      seed,
      startedAt: now,
      elapsedMs: 0,
      durationMs: 12000,
      isFinished: false,
      players: Object.fromEntries(
        room.players.map((player) => [
          player.id,
          {
            playerId: player.id,
            score: 0,
            pumpCount: 0,
            balloonSize: 1
          }
        ])
      ),
      world: {
        phase: 'live',
        remainingMs: 12000,
        targetBalloonSize: 3.5
      }
    };
  },
  applyInput({ round, player, input }) {
    if (input.type !== 'tap' || round.isFinished) return;
    const playerState = round.players[player.id];
    if (!playerState) return;
    playerState.pumpCount += 1;
    playerState.balloonSize = Number((1 + playerState.pumpCount * 0.14).toFixed(2));
    playerState.score = playerState.pumpCount;
    return asBalloonRoundState(round);
  },
  tick({ round, deltaMs }) {
    withRunningClock(round, deltaMs);
    return asBalloonRoundState(round);
  },
  isRoundComplete({ round }) {
    return round.world.remainingMs <= 0 || round.isFinished;
  },
  buildRankings({ round, scoreboard }) {
    return rankByScore(round, scoreboard);
  },
  buildSummary({ round, scoreboard, now }) {
    return buildSummary(round, 12000, rankByScore(round, scoreboard), now);
  }
};

export interface DodgeDropObstacle {
  id: string;
  laneX: number;
  y: number;
  speed: number;
}

export interface DodgeDropPlayerState {
  playerId: string;
  score: number;
  alive: boolean;
  x: number;
  direction: -1 | 0 | 1;
  surviveMs: number;
  hits: number;
}

export interface DodgeDropWorldState {
  phase: 'live' | 'finished';
  remainingMs: number;
  dangerSpeed: number;
  obstacles: DodgeDropObstacle[];
  nextSpawnInMs: number;
  leaderPlayerId?: string;
}

export type DodgeDropRoundState = GameRoundState<DodgeDropPlayerState, DodgeDropWorldState>;

function asDodgeDropRoundState(round: DodgeDropRoundState): DodgeDropRoundState {
  const leader = Object.values(round.players).sort((left, right) => right.score - left.score)[0];
  round.world.leaderPlayerId = leader?.playerId;
  return round;
}

function randomLane(seed: number): number {
  const normalized = Math.sin(seed) * 10000;
  return Math.max(8, Math.min(92, Math.round((normalized - Math.floor(normalized)) * 100)));
}

export const dodgeDropDefinition: GameDefinition<DodgeDropRoundState> = {
  id: 'dodge-drop',
  title: 'Dodge Drop',
  durationMs: 16000,
  minPlayers: 2,
  maxPlayers: 8,
  controllerLayout: {
    type: 'dual-zone',
    label: 'Move',
    hint: '按住左右區域閃避掉落物。'
  },
  createRoundState({ room, roundId, seed, now }) {
    return {
      roundId,
      gameId: 'dodge-drop',
      seed,
      startedAt: now,
      elapsedMs: 0,
      durationMs: 16000,
      isFinished: false,
      players: Object.fromEntries(
        room.players.map((player, index) => [
          player.id,
          {
            playerId: player.id,
            score: 0,
            alive: true,
            x: Math.round(((index + 1) / (room.players.length + 1)) * 100),
            direction: 0,
            surviveMs: 0,
            hits: 0
          }
        ])
      ),
      world: {
        phase: 'live',
        remainingMs: 16000,
        dangerSpeed: 18,
        obstacles: [],
        nextSpawnInMs: 700
      }
    };
  },
  applyInput({ round, player, input }) {
    const playerState = round.players[player.id];
    if (!playerState || !playerState.alive || round.isFinished) return;

    if (input.type === 'move_left_down') playerState.direction = -1;
    if (input.type === 'move_right_down') playerState.direction = 1;
    if (input.type === 'move_left_up' && playerState.direction === -1) playerState.direction = 0;
    if (input.type === 'move_right_up' && playerState.direction === 1) playerState.direction = 0;

    return asDodgeDropRoundState(round);
  },
  tick({ round, deltaMs }) {
    withRunningClock(round, deltaMs);

    Object.values(round.players).forEach((playerState) => {
      if (!playerState.alive) return;
      playerState.x = Math.max(5, Math.min(95, playerState.x + playerState.direction * deltaMs * 0.035));
      playerState.surviveMs += deltaMs;
      playerState.score = Math.floor(playerState.surviveMs / 100);
    });

    round.world.nextSpawnInMs -= deltaMs;
    const spawnCount = Math.max(0, Math.floor(Math.abs(Math.min(0, round.world.nextSpawnInMs)) / 350) + (round.world.nextSpawnInMs <= 0 ? 1 : 0));
    if (spawnCount > 0) {
      for (let index = 0; index < spawnCount; index += 1) {
        const obstacleSeed = round.seed + round.elapsedMs + index * 17;
        round.world.obstacles.push({
          id: `ob-${round.elapsedMs}-${index}`,
          laneX: randomLane(obstacleSeed),
          y: 0,
          speed: round.world.dangerSpeed + ((obstacleSeed % 7) + 2)
        });
      }
      round.world.nextSpawnInMs = 500;
    }

    round.world.obstacles = round.world.obstacles
      .map((obstacle) => ({ ...obstacle, y: obstacle.y + obstacle.speed * (deltaMs / 1000) * 22 }))
      .filter((obstacle) => obstacle.y <= 100);

    Object.values(round.players).forEach((playerState) => {
      if (!playerState.alive) return;
      const hit = round.world.obstacles.some((obstacle) => obstacle.y >= 84 && Math.abs(obstacle.laneX - playerState.x) <= 8);
      if (hit) {
        playerState.alive = false;
        playerState.hits += 1;
      }
    });

    if (Object.values(round.players).every((playerState) => !playerState.alive)) {
      round.isFinished = true;
      round.world.phase = 'finished';
      round.world.remainingMs = 0;
    }

    return asDodgeDropRoundState(round);
  },
  isRoundComplete({ round }) {
    return round.world.remainingMs <= 0 || round.isFinished;
  },
  buildRankings({ round, scoreboard }) {
    return rankByScore(round, scoreboard);
  },
  buildSummary({ round, scoreboard, now }) {
    return buildSummary(round, 16000, rankByScore(round, scoreboard), now);
  }
};

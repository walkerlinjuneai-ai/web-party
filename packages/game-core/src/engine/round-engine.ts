import type { ControllerInput, PlayerPresence, RoomSnapshot, RoundSummary, ScoreboardEntry } from '@party-pool/shared';
import type { GameDefinition, GameRoundState } from '../plugin.js';

function cloneScoreboard(scoreboard: ScoreboardEntry[]): ScoreboardEntry[] {
  return scoreboard.map((entry) => ({
    ...entry,
    roundScores: { ...entry.roundScores }
  }));
}

export class RoundEngine<TRoundState = GameRoundState> {
  constructor(
    private readonly room: RoomSnapshot,
    private readonly definition: GameDefinition<TRoundState>,
    private roundState: TRoundState,
    private scoreboard: ScoreboardEntry[]
  ) {}

  static create<TRoundState = GameRoundState>(args: {
    room: RoomSnapshot;
    definition: GameDefinition<TRoundState>;
    roundId: string;
    seed: number;
    now?: number;
  }): RoundEngine<TRoundState> {
    const now = args.now ?? Date.now();
    const roundState = args.definition.createRoundState({
      room: args.room,
      roundId: args.roundId,
      seed: args.seed,
      now
    });

    return new RoundEngine(args.room, args.definition, roundState, cloneScoreboard(args.room.scoreboard));
  }

  get state(): TRoundState {
    return structuredClone(this.roundState);
  }

  get gameId(): string {
    return this.definition.id;
  }

  get controllerLayout() {
    return this.definition.controllerLayout;
  }

  applyInput(player: PlayerPresence, input: ControllerInput, now = Date.now()): void {
    const next = this.definition.applyInput({
      room: this.room,
      round: this.roundState,
      player,
      input,
      now
    });

    if (next) {
      this.roundState = next;
    }
  }

  tick(deltaMs: number, now = Date.now()): void {
    const maybeRound = this.roundState as GameRoundState;
    maybeRound.elapsedMs += deltaMs;

    const next = this.definition.tick?.({
      room: this.room,
      round: this.roundState,
      now,
      deltaMs
    });

    if (next) {
      this.roundState = next;
    }

    if (this.definition.isRoundComplete({ room: this.room, round: this.roundState, now, deltaMs })) {
      (this.roundState as GameRoundState).isFinished = true;
    }
  }

  isComplete(now = Date.now()): boolean {
    return this.definition.isRoundComplete({
      room: this.room,
      round: this.roundState,
      now,
      deltaMs: 0
    });
  }

  finish(now = Date.now()): { scoreboard: ScoreboardEntry[]; summary: RoundSummary } {
    const rankings = this.definition.buildRankings({
      room: this.room,
      round: this.roundState,
      scoreboard: this.scoreboard,
      now
    });

    const nextScoreboard = cloneScoreboard(this.scoreboard);

    rankings.forEach((ranking) => {
      const existing = nextScoreboard.find((entry) => entry.playerId === ranking.playerId);
      if (!existing) {
        nextScoreboard.push({
          playerId: ranking.playerId,
          roundScores: { [this.getRoundId()]: ranking.score },
          totalScore: ranking.score
        });
        return;
      }

      existing.roundScores[this.getRoundId()] = ranking.score;
      existing.totalScore = ranking.totalScore;
    });

    nextScoreboard.sort((left, right) => right.totalScore - left.totalScore);
    nextScoreboard.forEach((entry, index) => {
      entry.placement = index + 1;
    });

    this.scoreboard = nextScoreboard;
    (this.roundState as GameRoundState).isFinished = true;

    const summary = this.definition.buildSummary({
      room: {
        ...this.room,
        scoreboard: nextScoreboard
      },
      round: this.roundState,
      scoreboard: nextScoreboard,
      now
    });

    return { scoreboard: nextScoreboard, summary };
  }

  private getRoundId(): string {
    const maybeRound = this.roundState as { roundId?: string };
    return maybeRound.roundId ?? `${this.definition.id}-${this.room.currentRoundIndex + 1}`;
  }
}

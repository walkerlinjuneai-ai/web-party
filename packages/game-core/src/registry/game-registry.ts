import type { GameDefinition } from '../plugin.js';

export class GameRegistry {
  private readonly definitions = new Map<string, GameDefinition>();

  register(definition: GameDefinition): this {
    if (this.definitions.has(definition.id)) {
      throw new Error(`Game already registered: ${definition.id}`);
    }

    this.definitions.set(definition.id, definition);
    return this;
  }

  get(gameId: string): GameDefinition {
    const definition = this.definitions.get(gameId);
    if (!definition) {
      throw new Error(`Unknown game: ${gameId}`);
    }
    return definition;
  }

  list(): GameDefinition[] {
    return [...this.definitions.values()];
  }
}

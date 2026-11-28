import type { Context, Intent, Intents } from "./context";

export type Command<K extends Intent> = (ctx: Context, payload: Intents[K]) => void | Promise<void>;

type Args<K extends Intent> = Intents[K] extends undefined ? [] : [payload: Intents[K]];

/**
 * Maps intents to commands. Mediators only know intents, so a feature's logic can be replaced
 * by mapping a different command without touching any view.
 */
export class CommandBus {
  readonly #commands = new Map<Intent, Command<never>>();

  readonly #context: () => Context;

  constructor(context: () => Context) {
    this.#context = context;
  }

  map<K extends Intent>(intent: K, command: Command<K>): this {
    this.#commands.set(intent, command as Command<never>);
    return this;
  }

  async dispatch<K extends Intent>(intent: K, ...args: Args<K>): Promise<void> {
    const command = this.#commands.get(intent) as Command<K> | undefined;
    if (!command) throw new Error(`No command is mapped to "${intent}"`);
    try {
      await command(this.#context(), args[0] as Intents[K]);
    } catch (error) {
      console.error(`Command "${intent}" failed`, error);
      throw error;
    }
  }
}

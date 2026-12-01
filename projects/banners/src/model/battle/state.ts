import type { Army, Hero, PlayerId } from "../state";

/** 0 is the left side of the field, 1 the right. */
export type Side = 0 | 1;

export type SideKind = "hero" | "garrison" | "creatures";

/** One army entering battle. */
export interface Combatant {
  owner: PlayerId | null;
  hero: Hero | null;
  army: Army;
  kind: SideKind;
}

export interface BattleSide {
  owner: PlayerId | null;
  hero: Hero | null;
  kind: SideKind;
}

export interface BattleStack {
  id: number;
  side: Side;
  /** The army slot it came from, so survivors go back where they were. */
  slot: number;
  unit: string;
  count: number;
  initialCount: number;
  /** Health of the top creature. */
  hp: number;
  col: number;
  row: number;
  shots: number;
  retaliations: number;
  defending: boolean;
  waited: boolean;
  speedBonus: number;
  /** From spells: attack and defense up or down, % less damage taken, always max damage. */
  attackBonus: number;
  defenseBonus: number;
  shield: number;
  blessed: boolean;
  /** Hexes moved this turn, for a charge. */
  moved: number;
}

export interface BattleOutcome {
  winner: Side;
  /** The side that fled, if the battle ended by retreat. */
  retreated: Side | null;
}

/** A battle in progress. Plain JSON, so it can be sent to the other player as a snapshot. */
export interface BattleState {
  columns: number;
  rows: number;
  seed: number;
  sides: [BattleSide, BattleSide];
  stacks: BattleStack[];
  /** Hex keys (row * columns + col) blocked by rocks and trees. */
  obstacles: number[];
  round: number;
  /** Stack ids still to act this round, in order. */
  queue: number[];
  current: number | null;
  /** A hero casts at most one spell per round. */
  spellCast: [number, number];
  outcome: BattleOutcome | null;
}

/** What a stack (or its hero) does on its turn. */
export type BattleAction =
  | { type: "move"; col: number; row: number }
  | { type: "melee"; target: number; from: number }
  | { type: "shoot"; target: number }
  | { type: "cast"; spell: string; target: number }
  | { type: "wait" }
  | { type: "defend" }
  | { type: "retreat" }
  | { type: "auto" };

export interface StrikeResult {
  attacker: number;
  target: number;
  ranged: boolean;
  damage: number;
  killed: number;
  /** The target evaded: no damage. */
  evaded?: boolean;
  /** A deathblow doubled the damage. */
  deathblow?: boolean;
  /** The hero's luck doubled the damage. */
  lucky?: boolean;
  /** Creatures the attacker raised by draining life. */
  drained?: number;
}

export interface SpellHit {
  target: number;
  amount: number;
  killed: number;
}

export interface SpellResult {
  side: Side;
  spell: string;
  target: number;
  amount: number;
  killed: number;
  /** Every stack the spell touched, the chosen target first. */
  hits: SpellHit[];
}

export interface BattleSummary {
  outcome: BattleOutcome;
  survivors: [Army, Army];
  /** Creatures lost per side. */
  slain: [number, number];
  /** Experience earned by each side: the health of the enemies it destroyed. */
  xp: [number, number];
  /** Lines like "12 militia", per side. */
  losses: [string[], string[]];
}

import { planAt } from "../controller/battle/runner";
import type { Context } from "../controller/context";
import { playerName } from "../controller/text";
import { h } from "../core/dom";
import {
  castableSpells,
  currentStack,
  damageRange,
  reachableHexes,
  speedOf,
  spellAmount,
  stackAt,
  unitOf,
} from "../model/battle/rules";
import type { BattleAction, BattleSide, BattleStack, BattleState } from "../model/battle/state";
import { heroStat, MASTERY_NAMES, maxMana, spellCost, spellMastery } from "../model/rules/heroes";
import { castles } from "../model/rules/world";
import { setupOf } from "../model/state";
import type { BattleScreenView, BattleSideCard } from "../view/battle/battle-screen-view";
import type { BattleFieldView, HexPointer } from "../view/battle/battle-view";
import { circleName, spellEffectText, unitTraits } from "../view/format";
import type { DialogLayer } from "../view/screens/dialog-layer";
import { playerColor } from "../view/theme";
import { crestOf, frameScheduler, isTyping, portraitOf } from "./present";

/**
 * Shows the battle held in the BattleModel and turns clicks and keys into battle orders.
 * Hover previews (reach, strike hex, damage) are view state computed here from the rules.
 */
export class BattleMediator {
  readonly #ctx: Context;
  readonly #screen: BattleScreenView;
  readonly #field: BattleFieldView;
  readonly #dialogs: DialogLayer;
  #pointer: HexPointer | null = null;
  #spellbookOpen = false;
  #pendingSpell: string | null = null;
  readonly #render = frameScheduler(() => this.#renderNow());

  constructor(
    ctx: Context,
    screen: BattleScreenView,
    field: BattleFieldView,
    host: HTMLElement,
    dialogs: DialogLayer,
  ) {
    this.#ctx = ctx;
    this.#screen = screen;
    this.#field = field;
    this.#dialogs = dialogs;
    const { battle } = ctx;
    battle.opened.add(() => {
      this.#reset();
      host.appendChild(screen.el);
      field.start();
      this.#render();
    });
    battle.changed.add(() => {
      if (battle.awaiting === null) this.#reset();
      this.#render();
    });
    battle.closed.add(() => {
      field.stop();
      field.setScene(null);
      screen.el.remove();
      this.#reset();
    });

    field.pointerMoved.add((p) => {
      this.#pointer = p;
      this.#render();
    });
    field.pointerClicked.add((p) => this.#click(p));
    screen.wait.add(() => this.#act({ type: "wait" }));
    screen.defend.add(() => this.#act({ type: "defend" }));
    screen.auto.add(() => void ctx.bus.dispatch("battle/auto"));
    screen.retreat.add(() => void this.#retreat());
    screen.spellbook.add(() => {
      this.#spellbookOpen = !this.#spellbookOpen;
      this.#render();
    });
    screen.spellPicked.add((spell) => {
      this.#spellbookOpen = false;
      this.#pendingSpell = spell;
      if (spell) {
        const def = ctx.content.spells[spell];
        battle.say(
          def?.target === "allEnemies" || def?.target === "allAllies"
            ? `${def.name} touches every ${def.target === "allEnemies" ? "enemy" : "friendly"} stack: click any stack to cast.`
            : `Choose ${def?.target === "enemy" ? "an enemy" : "a friendly"} stack for ${def?.name ?? "the spell"}.`,
        );
      } else this.#render();
    });
    document.addEventListener("keydown", (e) => this.#key(e));
  }

  #reset(): void {
    this.#spellbookOpen = false;
    this.#pendingSpell = null;
  }

  #commanding(state: BattleState): BattleStack | undefined {
    const stack = currentStack(state);
    return stack && this.#ctx.battle.awaiting === stack.id ? stack : undefined;
  }

  #act(action: BattleAction): void {
    const state = this.#ctx.battle.state;
    if (!state || !this.#commanding(state)) return;
    this.#reset();
    void this.#ctx.bus.dispatch("battle/act", action);
  }

  #click(p: HexPointer): void {
    const action = planAt(this.#ctx, p.col, p.row, p, this.#field.hexCenter, this.#pendingSpell);
    if (action) this.#act(action);
  }

  async #retreat(): Promise<void> {
    const choice = await this.#dialogs.custom({
      title: "Retreat?",
      content: h("p", null, "Your hero escapes to your castle, but the whole army is lost."),
      choices: [
        { label: "Keep fighting", tone: "primary" },
        { label: "Retreat", tone: "danger" },
      ],
      cancel: 0,
    });
    if (choice === 1) this.#act({ type: "retreat" });
  }

  #key(e: KeyboardEvent): void {
    const state = this.#ctx.battle.state;
    if (!state || isTyping(e) || document.querySelector(".scrim")) return;
    const key = e.key.toLowerCase();
    if (key === "a") void this.#ctx.bus.dispatch("battle/auto");
    if (!this.#commanding(state)) return;
    if (key === "w") this.#act({ type: "wait" });
    else if (key === "d") this.#act({ type: "defend" });
    else if (key === "s") {
      this.#spellbookOpen = !this.#spellbookOpen;
      this.#render();
    } else if (key === "escape" && (this.#pendingSpell || this.#spellbookOpen)) {
      this.#reset();
      this.#render();
    }
  }

  #sideCard(state: BattleState, side: BattleSide, index: 0 | 1): BattleSideCard {
    const { content } = this.#ctx;
    const color = playerColor(side.owner);
    const hero = side.hero;
    if (hero) {
      const def = content.heroes[hero.id];
      return {
        name: hero.name,
        subtitle: `Level ${hero.level} ${def?.title ?? "hero"} · ${side.owner === null ? "" : playerName(this.#ctx, side.owner)}`,
        portrait: portraitOf(content, hero.id),
        crest: crestOf(content, hero.faction),
        color,
        stats: `Atk ${heroStat(content, hero, "attack")} · Def ${heroStat(content, hero, "defense")} · Pow ${heroStat(content, hero, "power")}`,
        mana: { value: hero.mana, max: maxMana(content, hero) },
      };
    }
    const lead = state.stacks.find((s) => s.side === index);
    const unit = lead ? content.units[lead.unit] : undefined;
    return {
      name: side.kind === "garrison" ? "Castle garrison" : "Wandering creatures",
      subtitle: side.owner === null ? "Neutral" : playerName(this.#ctx, side.owner),
      portrait: unit?.icon ?? null,
      crest:
        side.owner !== null
          ? crestOf(content, setupOf(this.#ctx.game.state, side.owner).faction)
          : null,
      color,
      stats: null,
      mana: null,
    };
  }

  /** The line under the field: hover details and damage previews, or the battle chronicle. */
  #message(state: BattleState, stack: BattleStack | undefined): string {
    const { content } = this.#ctx;
    const p = this.#pointer;
    const target = p ? stackAt(state, p.col, p.row) : undefined;
    if (!target || !stack) return this.#ctx.battle.message;
    const u = unitOf(content, target);
    const traits = unitTraits(u).filter((t) => t !== "Ranged");
    let line = `${target.count} ${u.name} · Atk ${u.attack} Def ${u.defense} · Dmg ${u.minDamage}–${u.maxDamage} · HP ${target.hp}/${u.hp} · Speed ${speedOf(content, state, target)}${u.shots ? ` · Shots ${target.shots}` : ""}${traits.length ? ` · ${traits.join(", ")}` : ""}`;
    const plan = p
      ? planAt(this.#ctx, p.col, p.row, p, this.#field.hexCenter, this.#pendingSpell)
      : null;
    if (plan && (plan.type === "melee" || plan.type === "shoot")) {
      // A charge counts the hexes the attacker will cover on the way in.
      const moved =
        plan.type === "melee"
          ? (reachableHexes(content, state, stack).get(plan.from)?.distance ?? 0)
          : 0;
      const d = damageRange(content, state, { ...stack, moved }, target, plan.type === "shoot");
      line += ` — ${plan.type === "shoot" ? "Shoot" : "Attack"}: ${d.min}–${d.max} damage`;
    }
    return line;
  }

  #renderNow(): void {
    const { content, battle } = this.#ctx;
    const state = battle.state;
    if (!state) return;
    const stack = this.#commanding(state);
    const p = this.#pointer;
    const plan = p
      ? planAt(this.#ctx, p.col, p.row, p, this.#field.hexCenter, this.#pendingSpell)
      : null;
    const reach =
      stack && !this.#pendingSpell ? new Set(reachableHexes(content, state, stack).keys()) : null;
    this.#field.setScene({
      state,
      reach,
      strikeFrom: plan?.type === "melee" ? plan.from : null,
      hover: p ? { col: p.col, row: p.row } : null,
    });
    this.#field.canvas.style.cursor = plan
      ? plan.type === "move"
        ? "pointer"
        : "crosshair"
      : "default";

    const side = stack?.side;
    const sideInfo = side === undefined ? null : state.sides[side];
    const spells = side === undefined ? [] : castableSpells(content, state, side);
    const owner = sideInfo?.owner ?? null;
    const current = currentStack(state);
    const queue = [current, ...state.queue.map((id) => state.stacks[id])]
      .filter((s): s is BattleStack => !!s && s.count > 0)
      .slice(0, 12);
    this.#screen.render({
      sides: [this.#sideCard(state, state.sides[0], 0), this.#sideCard(state, state.sides[1], 1)],
      round: state.round,
      queue: queue.map((s, i) => ({
        icon: content.units[s.unit]?.icon ?? null,
        name: content.units[s.unit]?.name ?? s.unit,
        count: s.count,
        owner: state.sides[s.side].owner,
        current: i === 0 && s === current,
      })),
      message: this.#message(state, stack),
      commanding: !!stack,
      canWait: !!stack && !stack.waited,
      canCast: spells.length > 0,
      canRetreat:
        !!sideInfo?.hero && owner !== null && castles(this.#ctx.game.state, owner).length > 0,
      auto: battle.auto,
      pendingSpell: this.#pendingSpell,
      spells:
        this.#spellbookOpen && sideInfo?.hero && side !== undefined
          ? [...sideInfo.hero.spells]
              .sort((a, b) => (content.spells[a]?.level ?? 0) - (content.spells[b]?.level ?? 0))
              .flatMap((id) => {
                const s = content.spells[id];
                const hero = sideInfo.hero;
                if (!s || !hero) return [];
                return [
                  {
                    id,
                    name: `${s.name} · ${MASTERY_NAMES[spellMastery(content, hero) - 1]}`,
                    icon: s.icon,
                    cost: spellCost(content, hero, id),
                    effect: `${circleName(s.level)}: ${spellEffectText(s, spellAmount(content, state, side, id))}`,
                    enabled: spells.includes(id),
                  },
                ];
              })
          : null,
    });
  }
}

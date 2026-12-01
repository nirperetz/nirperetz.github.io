import { PRIMARY_STATS, type PrimaryStat } from "../content/types";
import type { Context } from "../controller/context";
import {
  artifactBonus,
  heroStat,
  maxMana,
  maxMovement,
  sightRadius,
  skillBonus,
  skillTreeOf,
  spellPower,
  xpForLevel,
} from "../model/rules/heroes";
import type { Hero } from "../model/state";
import { skillEffectText, unitStats, unitTraits } from "../view/format";
import type { HeroScreenProps, HeroScreenView } from "../view/screens/hero-screen-view";
import { playerColor } from "../view/theme";
import { formatNumber } from "../view/ui/components";
import { crestOf, frameScheduler, isTyping, portraitOf } from "./present";

const STAT_TEXT: Record<PrimaryStat, { label: string; hint: string }> = {
  attack: { label: "Attack", hint: "Added to every stack’s attack in battle" },
  defense: { label: "Defense", hint: "Added to every stack’s defense in battle" },
  power: { label: "Power", hint: "Makes every spell stronger" },
  knowledge: { label: "Lore", hint: "10 spell points for each point" },
};

/** Battle effects that read as "+N% …" or "+N …" lines in the hero screen. */
const BATTLE_EFFECTS = ["offense", "archery", "armor", "spellDamage", "speed"] as const;

export interface HeroScreenHooks {
  /** Opens the stack dialog (inspect, dismiss) for an army slot. */
  inspect(slot: number): Promise<void>;
}

/** The hero screen: shows the viewer's hero in full until it is closed. */
export class HeroMediator {
  readonly #ctx: Context;
  readonly #view: HeroScreenView;
  readonly #host: HTMLElement;
  #open = false;

  constructor(ctx: Context, view: HeroScreenView, host: HTMLElement, hooks: HeroScreenHooks) {
    this.#ctx = ctx;
    this.#view = view;
    this.#host = host;
    const render = frameScheduler(() => this.#render());
    ctx.game.changed.add(() => {
      if (this.#open) render();
    });
    ctx.game.loaded.add(() => this.close());
    view.close.add(() => this.close());
    view.openSkills.add(() => {
      const hero = this.#hero();
      if (hero) void ctx.ui.openSkills(hero);
    });
    view.slotClicked.add((slot) => void hooks.inspect(slot));
    // Capture phase: decide before a dialog or the skill tree on top closes itself, so one
    // Escape closes only the top layer.
    document.addEventListener(
      "keydown",
      (e) => {
        if (!this.#open || e.key !== "Escape" || isTyping(e)) return;
        if (document.querySelector(".scrim.is-open, .screen.skills")) return;
        this.close();
      },
      true,
    );
  }

  get isOpen(): boolean {
    return this.#open;
  }

  open(): void {
    if (!this.#hero()) return;
    this.#open = true;
    this.#render();
    if (!this.#view.el.isConnected) this.#host.appendChild(this.#view.el);
  }

  close(): void {
    this.#open = false;
    this.#view.el.remove();
  }

  #hero(): Hero | null {
    const state = this.#ctx.game.maybeState;
    return state ? state.heroes[this.#ctx.session.viewer(state)] : null;
  }

  #render(): void {
    const hero = this.#hero();
    const state = this.#ctx.game.maybeState;
    if (!hero || !state) {
      if (this.#open) this.close();
      return;
    }
    this.#view.render(this.#props(hero));
  }

  #props(hero: Hero): HeroScreenProps {
    const { content, session } = this.#ctx;
    const state = this.#ctx.game.state;
    const def = content.heroes[hero.id];
    const faction = content.factions[hero.faction];
    const floor = xpForLevel(content, hero.level - 1);
    const next = xpForLevel(content, hero.level);
    const tree = skillTreeOf(content, hero);
    const effectName = (e: keyof typeof content.skills.effectNames) =>
      content.skills.effectNames[e] ?? e;
    const signed = (n: number) => (n >= 0 ? `+${n}` : String(n));

    const stats = PRIMARY_STATS.map((stat) => {
      const fromItems = artifactBonus(content, hero, stat);
      const fromSkills = skillBonus(content, hero, stat);
      const parts = [`${hero[stat]} base`];
      if (fromItems) parts.push(`${signed(fromItems)} artifacts`);
      if (fromSkills) parts.push(`${signed(fromSkills)} skills`);
      return {
        label: STAT_TEXT[stat].label,
        value: heroStat(content, hero, stat),
        breakdown: parts.join(" · "),
        hint: STAT_TEXT[stat].hint,
      };
    });

    const castle = state.objects.find(
      (o) => o.kind === "castle" && o.x === hero.x && o.y === hero.y,
    );
    const location =
      castle && castle.kind === "castle"
        ? `Staying in ${castle.name}`
        : `In the wilds at ${hero.x + 1}, ${hero.y + 1} · day ${state.day}`;

    const regen = content.rules.manaRegenPerDay + skillBonus(content, hero, "manaRegen");
    const income = skillBonus(content, hero, "income");
    const moveBonus = maxMovement(content, hero) - content.rules.movementPerDay;
    const facts = [
      { label: "Sight", value: `${sightRadius(content, hero)} tiles around the hero` },
      {
        label: "Daily movement",
        value: `${formatNumber(maxMovement(content, hero))}${moveBonus ? ` (${signed(moveBonus)} from skills and artifacts)` : ""}`,
      },
      { label: "Spell points", value: `${maxMana(content, hero)} at most, ${signed(regen)} a day` },
      ...(income ? [{ label: "Gold", value: `${signed(income)} a day for the kingdom` }] : []),
      {
        label: "Experience",
        value: `${formatNumber(Math.max(0, next - hero.xp))} more to reach level ${hero.level + 1}`,
      },
    ];

    const bonuses = BATTLE_EFFECTS.flatMap((effect) => {
      const v = skillBonus(content, hero, effect);
      if (!v) return [];
      const name = effectName(effect);
      return [name.startsWith("%") ? `${signed(v)}${name}` : `${signed(v)} ${name.toLowerCase()}`];
    });
    const atk = heroStat(content, hero, "attack");
    const dfn = heroStat(content, hero, "defense");
    if (atk || dfn)
      bonuses.unshift(`${signed(atk)} attack and ${signed(dfn)} defense for every stack`);

    const army = hero.army.map((stack, slot) => {
      const unit = stack ? content.units[stack.unit] : undefined;
      if (!stack || !unit) return null;
      return {
        slot,
        icon: unit.icon,
        name: unit.name,
        count: stack.count,
        stats: unitStats(unit),
        traits: unitTraits(unit),
        health: stack.count * unit.hp,
      };
    });
    const present = army.filter((s) => s !== null);

    const power = heroStat(content, hero, "power");
    const spellDamage = skillBonus(content, hero, "spellDamage");
    const spells = hero.spells.flatMap((id) => {
      const s = content.spells[id];
      if (!s) return [];
      const raw = spellPower(content, id, power);
      const amount = s.effect === "damage" ? Math.round(raw * (1 + spellDamage / 100)) : raw;
      const effect =
        s.effect === "damage"
          ? `${amount} damage to one enemy stack`
          : s.effect === "heal"
            ? `Heals ${amount} health of the top creature in a friendly stack`
            : `${signed(amount)} speed for a friendly stack this battle`;
      return [
        { icon: s.icon, name: s.name, cost: s.manaCost, effect, castable: hero.mana >= s.manaCost },
      ];
    });

    const artifacts = hero.artifacts.flatMap((id) => {
      const a = content.artifacts[id];
      if (!a) return [];
      const detail = Object.entries(a.bonus)
        .map(([k, v]) => `${signed(v ?? 0)} ${k === "knowledge" ? "lore" : k}`)
        .join(", ");
      return [{ icon: a.icon, name: a.name, detail }];
    });

    const skills = hero.skills.flatMap((id) => {
      const n = tree.nodes[id];
      return n
        ? [{ icon: n.icon, name: n.name, effect: skillEffectText(content, n), branch: n.branch }]
        : [];
    });

    return {
      name: hero.name,
      title: def?.title ?? faction?.heroTitle ?? "hero",
      faction: faction?.name ?? "",
      bio: def?.bio ?? "",
      level: hero.level,
      portrait: portraitOf(content, hero.id),
      crest: crestOf(content, hero.faction),
      color: playerColor(hero.owner),
      location,
      interactive: session.isLocal(state, hero.owner),
      skillPoints: hero.skillPoints,
      xp: { value: hero.xp - floor, max: next - floor, total: hero.xp, next },
      stats,
      movement: { value: hero.movement, max: maxMovement(content, hero) },
      mana: { value: hero.mana, max: maxMana(content, hero), regen },
      facts,
      bonuses,
      army,
      armyTotals: {
        stacks: present.length,
        creatures: present.reduce((n, s) => n + s.count, 0),
        health: present.reduce((n, s) => n + s.health, 0),
      },
      spells,
      artifacts,
      skills,
    };
  }
}

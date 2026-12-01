import { PRIMARY_STATS, type PrimaryStat } from "../content/types";
import type { Context } from "../controller/context";
import {
  artifactBonus,
  heroSpellStrength,
  heroStat,
  MASTERY_NAMES,
  maxMana,
  maxMovement,
  maxSpellCircle,
  sightRadius,
  skillBonus,
  skillRank,
  skillTreeOf,
  spellCost,
  spellMastery,
  unitSpecialty,
  xpForLevel,
} from "../model/rules/heroes";
import { activeHero } from "../model/rules/world";
import type { Hero } from "../model/state";
import {
  circleName,
  skillEffectText,
  spellEffectText,
  unitAbilities,
  unitStats,
} from "../view/format";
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
    return state ? activeHero(state, this.#ctx.session.viewer(state)) : null;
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
    const necromancy = skillBonus(content, hero, "necromancy");
    const moveBonus = maxMovement(content, hero) - content.rules.movementPerDay;
    const facts = [
      { label: "Sight", value: `${sightRadius(content, hero)} tiles around the hero` },
      {
        label: "Daily movement",
        value: `${formatNumber(maxMovement(content, hero))}${moveBonus ? ` (${signed(moveBonus)} from skills, artifacts and specialty)` : ""}`,
      },
      { label: "Spell points", value: `${maxMana(content, hero)} at most, ${signed(regen)} a day` },
      ...(income ? [{ label: "Gold", value: `${signed(income)} a day for the kingdom` }] : []),
      ...(necromancy
        ? [{ label: "Necromancy", value: `Raises ${necromancy}% of slain foes as skeletons` }]
        : []),
      {
        label: "Magic",
        value: `${MASTERY_NAMES[spellMastery(content, hero) - 1]} mastery · learns spells up to ${circleName(maxSpellCircle(content, hero))}`,
      },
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
        traits: unitAbilities(unit).filter((a) => a.label !== "Ranged"),
        health: stack.count * unit.hp,
        boost: boostText(unitSpecialty(content, hero, unit.id), def?.specialty?.name),
      };
    });
    const present = army.filter((s) => s !== null);

    const mastery = MASTERY_NAMES[spellMastery(content, hero) - 1] ?? "Basic";
    const spells = hero.spells
      .flatMap((id) => {
        const s = content.spells[id];
        if (!s) return [];
        const cost = spellCost(content, hero, id);
        return [
          {
            icon: s.icon,
            name: `${s.name} · ${circleName(s.level)}`,
            cost,
            effect: `${mastery}: ${spellEffectText(s, heroSpellStrength(content, hero, id))}`,
            castable: hero.mana >= cost,
            level: s.level,
          },
        ];
      })
      .sort((a, b) => a.level - b.level);

    const artifacts = hero.artifacts.flatMap((id) => {
      const a = content.artifacts[id];
      if (!a) return [];
      const detail = Object.entries(a.bonus)
        .map(([k, v]) => `${signed(v ?? 0)} ${k === "knowledge" ? "lore" : k}`)
        .join(", ");
      return [{ icon: a.icon, name: a.name, detail }];
    });

    const skills = [...new Set(hero.skills)].flatMap((id) => {
      const n = tree.nodes[id];
      if (!n) return [];
      const rank = skillRank(hero, id);
      const roman = ["I", "II", "III", "IV", "V"][rank - 1] ?? String(rank);
      const total = {
        ...n,
        effects: Object.fromEntries(
          Object.entries(n.effects).map(([k, v]) => [k, (v ?? 0) * rank]),
        ),
      };
      return [
        {
          icon: n.icon,
          name: n.ranks > 1 ? `${n.name} ${roman}` : n.name,
          effect: skillEffectText(content, total),
          branch: n.hidden ? "Secret" : n.branch,
        },
      ];
    });

    return {
      name: hero.name,
      title: def?.title ?? faction?.heroTitle ?? "hero",
      faction: faction?.name ?? "",
      bio: def?.bio ?? "",
      specialty: def?.specialty
        ? { name: def.specialty.name, description: def.specialty.description }
        : null,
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

/** "+2 attack, +1 speed (Lance captain)", or null when the specialty does not touch this unit. */
function boostText(
  b: { attack: number; defense: number; speed: number },
  specialty: string | undefined,
): string | null {
  const parts = [
    b.attack ? `+${b.attack} attack` : null,
    b.defense ? `+${b.defense} defense` : null,
    b.speed ? `+${b.speed} speed` : null,
  ].filter(Boolean);
  return parts.length ? `${parts.join(", ")} from ${specialty ?? "the hero"}` : null;
}

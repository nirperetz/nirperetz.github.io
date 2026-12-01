import { RESOURCES } from "../content/types";
import type { Context } from "../controller/context";
import { playerName } from "../controller/text";
import { h } from "../core/dom";
import { Signal } from "../core/signal";
import { dailyIncome } from "../model/rules/economy";
import { heroStat, maxMana, maxMovement, xpForLevel } from "../model/rules/heroes";
import { activeHero, castles, dayOfWeek, heroesOf, weekOf } from "../model/rules/world";
import { purseOf, setupOf } from "../model/state";
import { unitAbilities, unitStats } from "../view/format";
import type { ChronicleView } from "../view/hud/chronicle-view";
import type { DockView } from "../view/hud/dock-view";
import type { HeroPanelView } from "../view/hud/hero-panel-view";
import type { TopBarView } from "../view/hud/top-bar-view";
import type { DialogLayer } from "../view/screens/dialog-layer";
import { helpContent } from "../view/screens/help";
import { playerColor } from "../view/theme";
import { crestOf, frameScheduler, isTyping, portraitOf, slotsOf } from "./present";

export interface HudViews {
  topBar: TopBarView;
  heroPanel: HeroPanelView;
  dock: DockView;
  chronicle: ChronicleView;
  dialogs: DialogLayer;
}

const NET_LABEL = {
  offline: null,
  connecting: "Connecting…",
  waiting: "Waiting for your friend",
  connected: null,
  lost: "Friend offline",
} as const;

/** Keeps the HUD in step with the game and turns HUD clicks into intents. */
export class HudMediator {
  /** The player asked for the hero screen (card, button or H). */
  readonly openHero = new Signal<void>();
  readonly #ctx: Context;
  readonly #v: HudViews;

  constructor(ctx: Context, views: HudViews) {
    this.#ctx = ctx;
    this.#v = views;
    const render = frameScheduler(() => this.#render());
    ctx.game.changed.add(render);
    ctx.session.changed.add(render);

    views.dock.endTurn.add(() => void ctx.bus.dispatch("turn/end"));
    views.dock.openTown.add(() => this.openTown());
    views.dock.centerHero.add(() => this.centerHero());
    views.heroPanel.openSkills.add(() => {
      const hero = this.#hero();
      if (hero) void ctx.ui.openSkills(hero);
    });
    views.heroPanel.slotClicked.add((slot) => void this.inspectStack(slot));
    views.heroPanel.openDetails.add(() => this.openHero.dispatch());
    views.heroPanel.selectHero.add((id) => void ctx.bus.dispatch("hero/select", { hero: id }));
    views.topBar.menu.add(() => void this.#menu());
    views.topBar.help.add(() => void this.showHelp());
    document.addEventListener("keydown", (e) => this.#key(e));
  }

  /** Map shortcuts, active only while the map is in front. */
  #key(e: KeyboardEvent): void {
    if (!this.#ctx.game.active || isTyping(e) || document.querySelector(".scrim, .screen")) return;
    const key = e.key.toLowerCase();
    if (key === "e") void this.#ctx.bus.dispatch("turn/end");
    else if (key === "t") this.openTown();
    else if (key === "h") this.openHero.dispatch();
    else if (key === "n") this.#nextHero();
    else if (key === " ") {
      this.centerHero();
      e.preventDefault();
    }
  }

  #hero() {
    const state = this.#ctx.game.maybeState;
    return state ? activeHero(state, this.#ctx.session.viewer(state)) : null;
  }

  /** Selects the viewer's next hero, preferring ones that can still move today. */
  #nextHero(): void {
    const state = this.#ctx.game.maybeState;
    if (!state) return;
    const mine = heroesOf(state, this.#ctx.session.viewer(state));
    const current = this.#hero();
    const start = current ? mine.indexOf(current) : -1;
    const order = mine.map((_, i) => mine[(start + 1 + i) % mine.length]).filter((h) => !!h);
    const next = order.find((h) => h.movement > 0) ?? order[0];
    if (next && next !== current) void this.#ctx.bus.dispatch("hero/select", { hero: next.id });
  }

  openTown(): void {
    const state = this.#ctx.game.maybeState;
    if (!state) return;
    const viewer = this.#ctx.session.viewer(state);
    const hero = activeHero(state, viewer);
    const own = castles(state, viewer);
    const castle = own.find((c) => hero && c.x === hero.x && c.y === hero.y) ?? own[0];
    if (castle) this.#ctx.ui.openTown(castle);
  }

  centerHero(): void {
    const hero = this.#hero();
    if (hero) this.#ctx.ui.centerOn(hero.x, hero.y);
  }

  async showHelp(): Promise<void> {
    const state = this.#ctx.game.maybeState;
    const names = state ? ([playerName(this.#ctx, 0), playerName(this.#ctx, 1)] as const) : null;
    await this.#v.dialogs.custom({
      title: "How to play",
      content: helpContent(names),
      choices: [{ label: "Back", tone: "primary" }],
      wide: true,
      cancel: 0,
    });
  }

  async #menu(): Promise<void> {
    const choice = await this.#v.dialogs.custom({
      title: "Menu",
      content: h("p", null, "Your campaign is saved in this browser at the end of every action."),
      choices: [
        { label: "Keep playing", tone: "primary" },
        { label: "How to play" },
        { label: "Back to the lobby" },
      ],
      cancel: 0,
    });
    if (choice === 1) await this.showHelp();
    if (choice === 2) this.#ctx.ui.showLobby();
  }

  /** The stack dialog for an army slot: its stats, and a way to dismiss it. */
  async inspectStack(slot: number): Promise<void> {
    const ctx = this.#ctx;
    const hero = this.#hero();
    const stack = hero?.army[slot];
    const unit = stack ? ctx.content.units[stack.unit] : undefined;
    if (!hero || !stack || !unit) return;
    const choice = await this.#v.dialogs.custom({
      title: `${stack.count} ${unit.name}`,
      image: unit.icon,
      content: [
        h("p", null, unitStats(unit)),
        ...unitAbilities(unit).map((a) =>
          h("p", { class: "ability" }, h("strong", null, `${a.label}. `), a.text),
        ),
        h("p", { class: "muted" }, `Grows by ${unit.growth} a week · costs ${unit.cost} gold`),
      ],
      choices: [
        { label: "Keep them", tone: "primary" },
        { label: "Dismiss this stack", tone: "danger" },
      ],
      cancel: 0,
    });
    if (choice === 1) await ctx.bus.dispatch("hero/dismiss", { hero, slot });
  }

  #render(): void {
    const { content, game, session } = this.#ctx;
    const state = game.maybeState;
    if (!state) return;
    const viewer = session.viewer(state);
    const income = dailyIncome(content, state, viewer);
    const purse = purseOf(state, viewer);
    const mine = session.isMyTurn(state);

    this.#v.topBar.render({
      title: playerName(this.#ctx, viewer),
      crest: crestOf(content, setupOf(state, viewer).faction),
      week: weekOf(state.day),
      day: dayOfWeek(state.day),
      turn:
        state.mode === "ai"
          ? null
          : {
              label:
                state.mode === "hotseat"
                  ? `${playerName(this.#ctx, state.turn)}’s turn`
                  : mine
                    ? "Your turn"
                    : `${playerName(this.#ctx, state.turn)} is moving`,
              mine,
            },
      resources: RESOURCES.map((id) => ({
        id,
        icon: content.rules.resourceIcons[id] ?? null,
        amount: purse[id],
        income: income[id],
      })),
      connection: state.mode === "online" ? NET_LABEL[session.netStatus] : null,
    });

    const hero = activeHero(state, viewer);
    if (!hero)
      this.#v.heroPanel.render({ fallen: true, canHire: castles(state, viewer).length > 0 });
    else {
      const def = content.heroes[hero.id];
      const floor = xpForLevel(content, hero.level - 1);
      const next = xpForLevel(content, hero.level);
      this.#v.heroPanel.render({
        name: hero.name,
        subtitle: `Level ${hero.level} ${def?.title ?? content.factions[hero.faction]?.heroTitle ?? "hero"}`,
        portrait: portraitOf(content, hero.id),
        crest: crestOf(content, hero.faction),
        color: playerColor(hero.owner),
        skillPoints: hero.skillPoints,
        stats: [
          {
            label: "Attack",
            value: heroStat(content, hero, "attack"),
            title: "Adds to every stack's attack",
          },
          {
            label: "Defense",
            value: heroStat(content, hero, "defense"),
            title: "Adds to every stack's defense",
          },
          { label: "Power", value: heroStat(content, hero, "power"), title: "Spell strength" },
          {
            label: "Lore",
            value: heroStat(content, hero, "knowledge"),
            title: "Knowledge: 10 spell points each",
          },
        ],
        movement: { value: hero.movement, max: maxMovement(content, hero) },
        mana: { value: hero.mana, max: maxMana(content, hero) },
        xp: { value: hero.xp - floor, max: next - floor, total: hero.xp, next },
        army: slotsOf(content, hero.army),
        roster: heroesOf(state, viewer).map((h) => ({
          id: h.id,
          name: h.name,
          portrait: portraitOf(content, h.id),
          selected: h === hero,
          tired: h.movement <= 0,
        })),
        spells: hero.spells.flatMap((id) => {
          const s = content.spells[id];
          return s ? [{ icon: s.icon, name: s.name, detail: `${s.manaCost} mana` }] : [];
        }),
        artifacts: hero.artifacts.flatMap((id) => {
          const a = content.artifacts[id];
          return a
            ? [
                {
                  icon: a.icon,
                  name: a.name,
                  detail: Object.entries(a.bonus)
                    .map(([k, v]) => `+${v} ${k}`)
                    .join(", "),
                },
              ]
            : [];
        }),
      });
    }

    this.#v.dock.render({
      canEndTurn: session.canAct(state),
      endLabel: state.mode === "ai" ? "End day" : "End turn",
      canOpenTown: castles(state, viewer).length > 0,
      canCenter: !!hero,
    });
    this.#v.chronicle.render(state.log);
  }
}

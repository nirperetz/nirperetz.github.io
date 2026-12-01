import type { Context } from "../controller/context";
import {
  affordableRecruits,
  baseUnit,
  buildBlocker,
  buildingById,
  buildingName,
  canTrade,
  dailyIncome,
  dwellingUnit,
  isUpgraded,
  type Trade,
  townBuildings,
  upgradable,
  upgradePrice,
} from "../model/rules/economy";
import { hireBlocker, tavernHeroes } from "../model/rules/tavern";
import { heroesOf, heroInCastle } from "../model/rules/world";
import { type Castle, purseOf } from "../model/state";
import { paintTown } from "../view/art/town";
import type { AssetStore } from "../view/assets";
import { unitStats, unitTraits } from "../view/format";
import type { BuildingOption, BuildingStatus, TownView } from "../view/screens/town-view";
import { crestOf, frameScheduler, isTyping, portraitOf, slotsOf } from "./present";

/** Opens a town, renders it from the model and turns its buttons into intents. */
export class TownMediator {
  readonly #ctx: Context;
  readonly #view: TownView;
  readonly #host: HTMLElement;
  readonly #assets: AssetStore;
  #castle: Castle | null = null;
  #panorama: { key: string; canvas: HTMLCanvasElement } | null = null;

  constructor(ctx: Context, view: TownView, host: HTMLElement, assets: AssetStore) {
    this.#ctx = ctx;
    this.#view = view;
    this.#host = host;
    this.#assets = assets;
    const render = frameScheduler(() => this.#render());
    ctx.game.changed.add(() => {
      if (this.#castle) render();
    });
    ctx.game.loaded.add(() => this.close());
    const castle = () => this.#castle as Castle;
    view.close.add(() => this.close());
    view.upgrade.add((tier) => void ctx.bus.dispatch("town/upgrade", { castle: castle(), tier }));
    view.recruit.add(
      ({ tier, count }) => void ctx.bus.dispatch("town/recruit", { castle: castle(), tier, count }),
    );
    view.build.add(
      (building) => void ctx.bus.dispatch("town/build", { castle: castle(), building }),
    );
    view.trade.add((trade) => void ctx.bus.dispatch("town/trade", { castle: castle(), trade }));
    view.hire.add((hero) => void ctx.bus.dispatch("town/hire", { castle: castle(), hero }));
    view.garrisonToHero.add(
      () => void ctx.bus.dispatch("town/garrison-to-hero", { castle: castle() }),
    );
    view.heroToGarrison.add(
      () => void ctx.bus.dispatch("town/hero-to-garrison", { castle: castle() }),
    );
    document.addEventListener("keydown", (e) => {
      if (this.#castle && e.key === "Escape" && !isTyping(e) && !document.querySelector(".scrim"))
        this.close();
    });
  }

  get isOpen(): boolean {
    return this.#castle !== null;
  }

  open(castle: Castle): void {
    this.#castle = castle;
    this.#render();
    if (!this.#view.el.isConnected) this.#host.appendChild(this.#view.el);
  }

  close(): void {
    if (!this.#castle) return;
    this.#castle = null;
    this.#view.el.remove();
    this.#ctx.game.commit();
  }

  #panoramaFor(castle: Castle): HTMLCanvasElement {
    const { content } = this.#ctx;
    const key = `${castle.faction}:${Object.keys(castle.built).sort().join(",")}`;
    if (this.#panorama?.key === key) return this.#panorama.canvas;
    const faction = content.factions[castle.faction];
    const look = faction?.town ?? {
      background: null,
      showWall: true,
      showKeep: true,
      slots: {},
      images: {},
    };
    const canvas = paintTown({
      built: castle.built,
      style: faction?.townStyle ?? "stone",
      look,
      uniques: townBuildings(content, castle).filter((b) => b.faction),
      backdrop: this.#assets.image(look.background),
      images: Object.fromEntries(
        Object.entries(look.images).map(([id, src]) => [id, this.#assets.image(src)]),
      ),
    });
    this.#panorama = { key, canvas };
    return canvas;
  }

  #render(): void {
    const castle = this.#castle;
    const state = this.#ctx.game.maybeState;
    if (!castle || !state || castle.owner === null) return;
    const { content, session } = this.#ctx;
    const owner = castle.owner;
    const purse = purseOf(state, owner);
    const visiting = heroInCastle(state, castle) ?? null;
    const armies = visiting ? [visiting.army, castle.garrison] : [castle.garrison];
    const blocker = hireBlocker(content, state, owner, castle);
    const count = heroesOf(state, owner).length;
    const faction = content.factions[castle.faction];
    const market = townBuildings(content, castle).some((b) => b.market && castle.built[b.id]);
    const { sell5For, buy5For } = content.rules.market;
    const trades: { trade: Trade; label: string }[] = [
      { trade: "sellWood", label: `Sell 5 wood → ${sell5For} gold` },
      { trade: "sellOre", label: `Sell 5 ore → ${sell5For} gold` },
      { trade: "buyWood", label: `Buy 5 wood ← ${buy5For} gold` },
      { trade: "buyOre", label: `Buy 5 ore ← ${buy5For} gold` },
    ];

    this.#view.render({
      name: castle.name,
      faction: faction?.name ?? "",
      crest: crestOf(content, castle.faction),
      panorama: this.#panoramaFor(castle),
      visitor: visiting?.name ?? null,
      income: dailyIncome(content, state, owner).gold,
      builtToday: castle.builtToday,
      purse,
      icons: content.rules.resourceIcons,
      recruits: (faction?.units ?? []).flatMap((_, tier) => {
        const unit = content.units[dwellingUnit(content, castle, tier)];
        if (!unit || !castle.built[`d${tier}`]) return [];
        return [
          {
            tier,
            name: unit.name,
            dwelling: faction?.dwellings[tier] ?? "",
            icon: unit.icon,
            stats: unitStats(unit),
            price: unit.cost,
            available: castle.available[tier] ?? 0,
            affordable: affordableRecruits(content, state, castle, tier),
            traits: unitTraits(unit),
            upgrade: (() => {
              const n = upgradable(content, castle, tier, armies);
              const from = content.units[baseUnit(content, castle, tier)];
              if (!n || !from) return null;
              const price = upgradePrice(content, from.id);
              return {
                from: from.name,
                count: n,
                price,
                affordable: Math.min(n, Math.floor(purse.gold / price)),
              };
            })(),
            upgradeTo:
              !isUpgraded(content, castle, tier) && unit.upgrade
                ? (content.units[unit.upgrade]?.name.toLowerCase() ?? null)
                : null,
          },
        ];
      }),
      buildings: townBuildings(content, castle).map((b): BuildingOption => {
        const blocker = buildBlocker(state, castle, b);
        const requirement = b.requires ? buildingById(content, b.requires) : undefined;
        const status: BuildingStatus =
          blocker === "built"
            ? "built"
            : blocker === "builtToday"
              ? "builtToday"
              : blocker === "requires"
                ? "requires"
                : blocker === "cost"
                  ? "cost"
                  : "available";
        const tierUnit =
          b.tier !== null ? content.units[dwellingUnit(content, castle, b.tier)] : undefined;
        const upgraded =
          b.upgrades !== null
            ? content.units[content.units[baseUnit(content, castle, b.upgrades)]?.upgrade ?? ""]
            : undefined;
        return {
          id: b.id,
          name: buildingName(content, castle, b),
          description: tierUnit
            ? `Houses ${tierUnit.name.toLowerCase()} · +${tierUnit.growth} a week`
            : upgraded
              ? `Trains ${upgraded.name.toLowerCase()} and upgrades the ones you have`
              : b.description,
          icon: b.icon,
          price: b.cost,
          status,
          requirement: requirement ? buildingName(content, castle, requirement) : null,
          unique: !!b.faction,
        };
      }),
      market: market
        ? trades.map((t) => ({ ...t, enabled: canTrade(content, purse, t.trade) }))
        : null,
      garrison: slotsOf(content, castle.garrison),
      heroArmy: visiting ? slotsOf(content, visiting.army) : null,
      tavern: {
        price: content.rules.heroHireCost,
        count: `${count} of ${content.rules.maxHeroes} heroes`,
        blocker:
          blocker === "limit"
            ? `You already lead ${count} heroes, the most allowed.`
            : blocker === "gold"
              ? `A hero costs ${content.rules.heroHireCost.toLocaleString("en-US")} gold.`
              : blocker === "crowded"
                ? "No room around the castle: move a hero out first."
                : null,
        heroes: tavernHeroes(content, state, castle).map((d) => ({
          id: d.id,
          name: d.name,
          title: `${d.title} · ${content.factions[d.faction]?.name ?? ""}`,
          portrait: portraitOf(content, d.id),
          specialty: d.specialty ? `${d.specialty.name}: ${d.specialty.description}` : null,
        })),
      },
      canTakeGarrison: !!visiting && castle.garrison.some(Boolean),
      canLeaveArmy: !!visiting && visiting.army.some(Boolean),
      interactive: session.isLocal(state, owner) && session.isMyTurn(state),
    });
  }
}

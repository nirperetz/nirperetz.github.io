import { newGameCode } from "../controller/commands/online";
import type { Context } from "../controller/context";
import { generateMap } from "../model/mapgen";
import { extraSeats, type GameOptions, setupForHero } from "../model/new-game";
import { dayOfWeek, weekOf } from "../model/rules/world";
import type { GameState, PlayerSetup } from "../model/state";
import { SaveStore } from "../services/save-store";
import { context2d } from "../view/art/ink";
import { bakeTerrain } from "../view/art/terrain";
import type { AssetStore } from "../view/assets";
import type { LobbyMode, LobbyView } from "../view/screens/lobby-view";
import { crestOf, portraitOf } from "./present";

const when = (s: GameState) => `week ${weekOf(s.day)}, day ${dayOfWeek(s.day)}`;

/** The title screen: picks, saved games and the ways to start. */
export class LobbyMediator {
  readonly #ctx: Context;
  readonly #view: LobbyView;
  readonly #host: HTMLElement;
  readonly #assets: AssetStore;
  readonly #onlineAvailable: boolean;
  #picks: [string, string];
  #settings: { difficulty: string; mapSize: string; players: number };
  #backdropPainted = false;

  constructor(
    ctx: Context,
    view: LobbyView,
    host: HTMLElement,
    assets: AssetStore,
    onlineAvailable: boolean,
  ) {
    this.#ctx = ctx;
    this.#view = view;
    this.#host = host;
    this.#assets = assets;
    this.#onlineAvailable = onlineAvailable;
    const [a, b] = ctx.content.rules.players;
    const saved = ctx.saves.lobbyPicks;
    this.#picks = saved?.every((id) => id in ctx.content.heroes)
      ? saved
      : [a?.hero ?? "", b?.hero ?? ""];

    const rules = ctx.content.rules;
    const kept = ctx.saves.lobbySettings;
    this.#settings = {
      difficulty:
        kept && kept.difficulty in rules.difficulties ? kept.difficulty : rules.defaultDifficulty,
      mapSize: kept && kept.mapSize in rules.mapSizes ? kept.mapSize : rules.defaultMapSize,
      players: Math.min(4, Math.max(2, kept?.players ?? 2)),
    };
    view.settingsChanged.add((patch) => {
      this.#settings = { ...this.#settings, ...patch };
      ctx.saves.lobbySettings = this.#settings;
      this.#render();
    });
    view.picked.add(({ side, hero }) => {
      this.#picks[side] = hero;
      ctx.saves.lobbyPicks = this.#picks;
      this.#render();
    });
    view.startNew.add(
      (mode) =>
        void ctx.bus.dispatch("game/start", {
          mode,
          setup: this.#setup(mode),
          options: this.#options(),
        }),
    );
    view.resume.add((mode) => {
      if (mode === "online") {
        const last = ctx.saves.lastOnline;
        const state = last ? ctx.saves.load(SaveStore.key("online", last)) : null;
        if (last && state)
          void ctx.bus.dispatch("online/host", { code: last.code, setup: null, resume: state });
        return;
      }
      const state = ctx.saves.load(SaveStore.key(mode));
      if (state) void ctx.bus.dispatch("game/resume", { state });
    });
    view.host.add(
      () =>
        void ctx.bus.dispatch("online/host", {
          code: newGameCode(),
          setup: this.#setup("online"),
          options: this.#options(),
          resume: null,
        }),
    );
    view.join.add((code) => {
      const url = new URL(location.href);
      url.searchParams.set("join", code);
      location.href = url.toString();
    });
  }

  get help() {
    return this.#view.help;
  }

  /**
   * The seats: the two chosen banners, then random factions for players three and four.
   * Against the computer every seat but the first is a computer; online is always two people.
   */
  #setup(mode: LobbyMode | "online"): PlayerSetup[] {
    const { content } = this.#ctx;
    const computer = mode === "ai";
    const chosen = [
      setupForHero(content, this.#picks[0]),
      setupForHero(content, this.#picks[1], computer),
    ];
    return mode === "online"
      ? chosen
      : extraSeats(content, chosen, this.#settings.players, computer);
  }

  #options(): GameOptions {
    return { difficulty: this.#settings.difficulty, mapSize: this.#settings.mapSize };
  }

  show(): void {
    this.#render();
    if (!this.#view.el.isConnected) this.#host.appendChild(this.#view.el);
    requestAnimationFrame(() => this.#paintBackdrop());
  }

  hide(): void {
    this.#view.el.remove();
  }

  get visible(): boolean {
    return this.#view.el.isConnected;
  }

  #render(): void {
    const { content, saves } = this.#ctx;
    const ai = saves.load(SaveStore.key("ai"));
    const hotseat = saves.load(SaveStore.key("hotseat"));
    const last = saves.lastOnline;
    const online = last?.role === "host" ? saves.load(SaveStore.key("online", last)) : null;
    this.#view.render({
      title: content.rules.title,
      picks: this.#picks,
      onlineAvailable: this.#onlineAvailable,
      settings: {
        ...this.#settings,
        difficulties: Object.entries(content.rules.difficulties).map(([id, d]) => ({
          id,
          name: d.name,
          description: d.description,
        })),
        mapSizes: Object.entries(content.rules.mapSizes).map(([id, m]) => ({
          id,
          name: m.name,
          detail: `${m.width} × ${m.height}`,
        })),
      },
      saves: {
        ai: ai ? when(ai) : null,
        hotseat: hotseat ? when(hotseat) : null,
        online: last && online ? { code: last.code, label: when(online) } : null,
      },
      heroes: Object.values(content.heroes).map((hero) => {
        const faction = content.factions[hero.faction];
        return {
          id: hero.id,
          name: hero.name,
          title: hero.title,
          bio: hero.bio,
          specialty: hero.specialty
            ? `${hero.specialty.name}: ${hero.specialty.description}`
            : null,
          faction: hero.faction,
          factionName: faction?.name ?? "",
          castle: faction?.castleName ?? "",
          portrait: portraitOf(content, hero.id),
          crest: crestOf(content, hero.faction),
        };
      }),
    });
  }

  /** A drifting glimpse of a generated world behind the title. */
  #paintBackdrop(): void {
    if (this.#backdropPainted) return;
    this.#backdropPainted = true;
    const { content } = this.#ctx;
    const map = generateMap(content, 20261127);
    const ts = content.rules.tileSize;
    const terrain = bakeTerrain({
      terrain: map.terrain,
      width: map.width,
      height: map.height,
      tileSize: ts,
      defs: content.terrain,
      tiles: content.terrain.map((t) => this.#assets.image(t.tile)),
      seed: 7,
    });
    const canvas = this.#view.backdrop;
    canvas.width = terrain.width;
    canvas.height = terrain.height;
    context2d(canvas).drawImage(terrain, 0, 0);
  }
}

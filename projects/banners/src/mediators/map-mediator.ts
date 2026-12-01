import type { Context } from "../controller/context";
import { waitingText } from "../controller/text";
import { maxMovement } from "../model/rules/heroes";
import { findPaths, type PathField, routeTo, stepCost } from "../model/rules/pathfinding";
import { activeHero, heroAt, objectAt, tileIndex } from "../model/rules/world";
import { fogOf, type GameState } from "../model/state";
import { describeTile } from "../view/format";
import type { MinimapView } from "../view/hud/minimap-view";
import type { MapHint, TooltipView } from "../view/hud/tooltip-view";
import type { MapView, RouteStep, Tile } from "../view/map/map-view";
import { frameScheduler, isTyping } from "./present";

export interface MapViews {
  map: MapView;
  minimap: MinimapView;
  tooltip: TooltipView;
}

/**
 * The adventure map's mediator. Planning a route is view state (click once to preview, again to
 * go), so it lives here; travelling is an intent for the controller.
 */
export class MapMediator {
  readonly #ctx: Context;
  readonly #v: MapViews;
  #destination: number | null = null;
  #paths: PathField | null = null;
  #hover: Tile | null = null;
  #enabled = false;

  constructor(ctx: Context, views: MapViews) {
    this.#ctx = ctx;
    this.#v = views;
    const refreshMinimap = frameScheduler(() => this.#renderMinimap());

    ctx.game.loaded.add(() => {
      this.#destination = null;
      this.#paths = null;
    });
    ctx.game.changed.add(() => {
      this.#paths = null;
      this.#updateScene();
      refreshMinimap();
      const walker = ctx.session.walking;
      if (walker && ctx.session.isLocal(ctx.game.state, walker.owner))
        views.map.follow(walker.x, walker.y);
    });
    ctx.session.changed.add(() => this.#updateScene());
    views.map.cameraMoved.add(refreshMinimap);
    views.map.hovered.add((tile) => {
      this.#hover = tile;
      this.#renderHint();
    });
    views.map.clicked.add((tile) => void this.#click(tile));
    views.minimap.jump.add(({ x, y }) => views.map.centerOn(x - 0.5, y - 0.5));
    document.addEventListener("keydown", (e) => this.#key(e));
  }

  /** Shows or hides the map (it stops drawing while the lobby is up). */
  setEnabled(enabled: boolean): void {
    this.#enabled = enabled;
    if (enabled) this.#v.map.start();
    else this.#v.map.stop();
  }

  centerOn(x: number, y: number): void {
    this.#v.map.centerOn(x, y);
  }

  #state(): GameState | null {
    return this.#ctx.game.maybeState;
  }

  #pathsFor(state: GameState): PathField | null {
    const hero = activeHero(state, this.#ctx.session.viewer(state));
    if (!hero) return null;
    this.#paths ??= findPaths(this.#ctx.content, state, hero);
    return this.#paths;
  }

  #route(state: GameState): RouteStep[] {
    if (this.#destination === null || !this.#ctx.session.isMyTurn(state)) return [];
    const hero = activeHero(state, this.#ctx.session.viewer(state));
    const paths = this.#pathsFor(state);
    if (!hero || !paths) return [];
    let movement = hero.movement;
    let from = tileIndex(state, hero.x, hero.y);
    return routeTo(paths, this.#destination).map((i) => {
      movement -= stepCost(this.#ctx.content, state, from, i);
      from = i;
      return { x: i % state.width, y: Math.floor(i / state.width), today: movement >= 0 };
    });
  }

  #updateScene(): void {
    const state = this.#state();
    if (!state) return;
    if (this.#ctx.session.busy) this.#destination = null;
    this.#v.map.setScene({
      state,
      viewer: this.#ctx.session.viewer(state),
      route: this.#route(state),
      walking: this.#ctx.session.walking,
    });
  }

  #renderMinimap(): void {
    const state = this.#state();
    if (state) this.#v.minimap.render(state, this.#ctx.session.viewer(state), this.#v.map.viewport);
  }

  #renderHint(): void {
    const state = this.#state();
    const tile = this.#hover;
    if (!state || !tile) {
      this.#v.tooltip.render(null);
      return;
    }
    const hint: MapHint = describeTile(
      this.#ctx.content,
      state,
      this.#ctx.session.viewer(state),
      tile.x,
      tile.y,
    );
    if (this.#destination === tileIndex(state, tile.x, tile.y))
      hint.route = this.#routeSummary(state);
    this.#v.tooltip.render(hint);
  }

  #routeSummary(state: GameState): string {
    const hero = activeHero(state, this.#ctx.session.viewer(state));
    const paths = this.#pathsFor(state);
    if (!hero || !paths || this.#destination === null) return "";
    const cost = paths.cost[this.#destination] ?? 0;
    if (cost <= hero.movement) return "Reachable today · click again to travel";
    const days = Math.ceil((cost - hero.movement) / maxMovement(this.#ctx.content, hero)) + 1;
    return `About ${days} days · click again to set out`;
  }

  async #click(tile: Tile): Promise<void> {
    const { session, ui } = this.#ctx;
    const state = this.#state();
    if (!state || session.busy || state.over) return;
    const viewer = session.viewer(state);
    const object = objectAt(state, tile.x, tile.y);
    const ownCastle = object?.kind === "castle" && object.owner === viewer ? object : null;
    if (!session.isMyTurn(state)) {
      if (ownCastle) ui.openTown(ownCastle);
      else ui.toast(waitingText(this.#ctx));
      return;
    }
    const hero = activeHero(state, viewer);
    // Tapping another of your heroes selects it instead of walking there.
    const mine = heroAt(state, tile.x, tile.y);
    if (mine && mine.owner === viewer && mine !== hero) {
      this.#destination = null;
      await this.#ctx.bus.dispatch("hero/select", { hero: mine.id });
      return;
    }
    if (!hero || (hero.x === tile.x && hero.y === tile.y)) {
      if (ownCastle) ui.openTown(ownCastle);
      return;
    }
    const target = tileIndex(state, tile.x, tile.y);
    const paths = this.#pathsFor(state);
    if (!paths || !Number.isFinite(paths.cost[target] ?? Number.POSITIVE_INFINITY)) {
      this.#destination = null;
      ui.toast(fogOf(state, viewer)[target] ? "No path there" : "Unexplored land");
      this.#updateScene();
      return;
    }
    if (this.#destination === target) {
      this.#destination = null;
      this.#updateScene();
      await this.#ctx.bus.dispatch("hero/travel", tile);
      return;
    }
    this.#destination = target;
    this.#updateScene();
    this.#renderHint();
  }

  #key(e: KeyboardEvent): void {
    if (
      !this.#enabled ||
      isTyping(e) ||
      document.querySelector(".scrim, .screen.town, .screen.skills, .screen.battle")
    )
      return;
    const ts = this.#ctx.content.rules.tileSize * 3;
    const pan: Record<string, [number, number]> = {
      ArrowLeft: [-ts, 0],
      ArrowRight: [ts, 0],
      ArrowUp: [0, -ts],
      ArrowDown: [0, ts],
    };
    const delta = pan[e.key];
    if (delta) {
      this.#v.map.panBy(...delta);
      e.preventDefault();
    } else if (e.key === "+" || e.key === "=") this.#v.map.zoomBy(1.15);
    else if (e.key === "-") this.#v.map.zoomBy(1 / 1.15);
  }
}

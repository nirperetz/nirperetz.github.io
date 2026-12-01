import "./styles/index.css";
import { ContentError, loadContent } from "./content/load";
import { CommandBus } from "./controller/command-bus";
import { mapCommands } from "./controller/commands";
import { installOnline } from "./controller/commands/online";
import type { Context } from "./controller/context";
import { playerName } from "./controller/text";
import { byId, h, mount } from "./core/dom";
import { BattleMediator } from "./mediators/battle-mediator";
import { HeroMediator } from "./mediators/hero-mediator";
import { HudMediator } from "./mediators/hud-mediator";
import { LobbyMediator } from "./mediators/lobby-mediator";
import { MapMediator } from "./mediators/map-mediator";
import { crestOf, portraitOf } from "./mediators/present";
import { SkillsMediator } from "./mediators/skills-mediator";
import { TownMediator } from "./mediators/town-mediator";
import { UiAdapter } from "./mediators/ui-adapter";
import { BattleModel } from "./model/battle-model";
import { GameModel } from "./model/game-model";
import { SessionModel } from "./model/session-model";
import { NetService } from "./services/net/net-service";
import { SaveStore } from "./services/save-store";
import { AssetStore } from "./view/assets";
import { BattleScreenView } from "./view/battle/battle-screen-view";
import { BattleFieldView } from "./view/battle/battle-view";
import { ChronicleView } from "./view/hud/chronicle-view";
import { DockView } from "./view/hud/dock-view";
import { HeroPanelView } from "./view/hud/hero-panel-view";
import { MinimapView } from "./view/hud/minimap-view";
import { TooltipView } from "./view/hud/tooltip-view";
import { TopBarView } from "./view/hud/top-bar-view";
import { MapView } from "./view/map/map-view";
import { BannerLayer, DialogLayer, ToastLayer } from "./view/screens/dialog-layer";
import { EndingView } from "./view/screens/ending-view";
import { HeroScreenView } from "./view/screens/hero-screen-view";
import { LobbyView } from "./view/screens/lobby-view";
import { SkillTreeView } from "./view/screens/skill-tree-view";
import { TownView } from "./view/screens/town-view";
import { SpriteDrawer } from "./view/sprites";
import { playerColor } from "./view/theme";

/**
 * Composition root: builds the models, services, views and mediators, maps intents to
 * commands, then shows the lobby (or joins an online game from an invite link).
 *
 *   view ──signal──▶ mediator ──intent──▶ command ──▶ model ──signal──▶ mediator ──▶ view
 */
async function boot(): Promise<void> {
  const app = byId("app");
  const [content] = await Promise.all([loadContent(), document.fonts?.ready]);
  const assets = new AssetStore();
  await assets.preload(content);
  document.title = content.rules.title;

  // Models and services
  const game = new GameModel();
  const session = new SessionModel();
  const battle = new BattleModel();
  const saves = new SaveStore(content);
  const net = new NetService();

  // Views
  const sprites = new SpriteDrawer(content, assets);
  const dialogs = new DialogLayer();
  const toasts = new ToastLayer();
  const banners = new BannerLayer();
  const map = new MapView(byId<HTMLCanvasElement>("map"), content, assets, sprites);
  const topBar = new TopBarView();
  const heroPanel = new HeroPanelView();
  const dock = new DockView();
  const chronicle = new ChronicleView();
  const minimap = new MinimapView(content);
  const tooltip = new TooltipView();
  const battleScreen = new BattleScreenView();
  const battleField = new BattleFieldView(battleScreen.canvas, content, sprites);
  byId("hud-top").append(topBar.el);
  byId("hud-right").append(heroPanel.el);
  byId("hud-bottom-left").append(minimap.el, chronicle.el);
  byId("hud-bottom-center").append(tooltip.el);
  byId("hud-bottom-right").append(dock.el);
  byId("overlays").append(banners.el, toasts.el, dialogs.el);
  const screens = byId("screens");

  // Context: what commands can reach
  const ui = new UiAdapter(dialogs, toasts, banners);
  const ctx: Context = {
    content,
    game,
    session,
    battle,
    saves,
    net,
    ui,
    battleView: battleField,
    bus: new CommandBus(() => ctx),
  };
  mapCommands(ctx.bus);
  installOnline(ctx);

  // Mediators
  const mapMediator = new MapMediator(ctx, { map, minimap, tooltip });
  const hud = new HudMediator(ctx, { topBar, heroPanel, dock, chronicle, dialogs });
  const town = new TownMediator(ctx, new TownView(), screens, assets);
  const skills = new SkillsMediator(ctx, new SkillTreeView(), screens);
  const hero = new HeroMediator(ctx, new HeroScreenView(), screens, {
    inspect: (slot) => hud.inspectStack(slot),
  });
  hud.openHero.add(() => hero.open());
  new BattleMediator(ctx, battleScreen, battleField, screens, dialogs);
  const lobby = new LobbyMediator(
    ctx,
    new LobbyView(),
    screens,
    assets,
    typeof RTCPeerConnection === "function",
  );
  lobby.help.add(() => void hud.showHelp());

  const enterGame = () => {
    app.dataset.screen = "game";
    mapMediator.setEnabled(true);
  };
  const endingView = new EndingView();
  ui.attach({
    ending: (e) =>
      endingView.show(screens, {
        victory: e.victory,
        title: e.title,
        subtitle: e.subtitle,
        quip: e.quip,
        color: playerColor(e.player),
        crest: crestOf(content, game.maybeState?.setup[e.player]?.faction ?? ""),
        heroes: e.heroes.map((id) => ({
          name: content.heroes[id]?.name ?? id,
          portrait: portraitOf(content, id),
        })),
        stats: e.stats,
      }),
    town,
    hero,
    skills,
    map: mapMediator,
    lobby,
    playerName: (p) => playerName(ctx, p),
    isViewer: (p) => !!game.maybeState && session.viewer(game.state) === p,
    enterGame,
  });
  game.loaded.add(enterGame);

  if (import.meta.env.DEV) Object.assign(window, { vale: ctx }); // console access while developing

  const join = new URLSearchParams(location.search).get("join");
  if (join) {
    enterGame();
    void dialogs.custom({
      title: `Joining game ${join}`,
      content: h("p", null, "Riding to your friend’s castle… Keep this page open."),
      choices: [],
    });
    await ctx.bus.dispatch("online/join", { code: join.toLowerCase().replace(/[^a-z0-9]/g, "") });
  } else {
    app.dataset.screen = "lobby";
    lobby.show();
  }
}

boot().catch((error: unknown) => {
  console.error(error);
  const message = error instanceof Error ? error.message : String(error);
  mount(
    byId("app"),
    h(
      "div",
      { class: "fatal" },
      h("h1", null, "The banners could not be raised"),
      h("p", null, message),
      h(
        "p",
        { class: "muted" },
        error instanceof ContentError
          ? "Fix the data file named above and reload."
          : "Serve the folder over HTTP (pnpm dev) and use a browser with WebGL.",
      ),
    ),
  );
});

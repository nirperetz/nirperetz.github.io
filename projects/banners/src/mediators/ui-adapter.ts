import type { Ending, Prompt, UiPort } from "../controller/ports";
import { h } from "../core/dom";
import type { Castle, Hero, PlayerId } from "../model/state";
import type { BannerLayer, DialogLayer, ToastLayer } from "../view/screens/dialog-layer";
import { playerColor } from "../view/theme";
import { button } from "../view/ui/components";

/** The pieces of the UI the adapter forwards to, attached once they exist. */
export interface UiParts {
  town: { open(castle: Castle): void; close(): void };
  hero: { close(): void };
  skills: { open(hero: Hero): Promise<void> };
  map: { centerOn(x: number, y: number): void };
  lobby: { hide(): void };
  ending(ending: Ending): Promise<void>;
  playerName(player: PlayerId): string;
  isViewer(player: PlayerId): boolean;
  enterGame(): void;
}

/**
 * Implements the controller's UI port on top of the view layer. This is the only place
 * commands reach the screen through, which keeps them free of DOM code.
 */
export class UiAdapter implements UiPort {
  readonly #dialogs: DialogLayer;
  readonly #toasts: ToastLayer;
  readonly #banners: BannerLayer;
  #parts: UiParts | null = null;

  constructor(dialogs: DialogLayer, toasts: ToastLayer, banners: BannerLayer) {
    this.#dialogs = dialogs;
    this.#toasts = toasts;
    this.#banners = banners;
  }

  attach(parts: UiParts): void {
    this.#parts = parts;
  }

  get #ui(): UiParts {
    if (!this.#parts) throw new Error("UiAdapter used before attach()");
    return this.#parts;
  }

  choose(prompt: Prompt): Promise<number> {
    return this.#dialogs.ask(prompt);
  }

  toast(text: string): void {
    this.#toasts.show(text);
  }

  openTown(castle: Castle): void {
    this.#ui.town.open(castle);
  }

  openSkills(hero: Hero): Promise<void> {
    return this.#ui.skills.open(hero);
  }

  centerOn(x: number, y: number): void {
    this.#ui.map.centerOn(x, y);
  }

  showLobby(): void {
    const url = new URL(location.href);
    url.searchParams.delete("join");
    location.href = url.toString();
  }

  showInvite(code: string, link: string): void {
    this.closeOverlays();
    const copy = button("Copy link", {
      tone: "accent",
      onClick: async () => {
        try {
          await navigator.clipboard.writeText(link);
          this.toast("Link copied");
        } catch {
          this.toast("Select the link and copy it");
        }
      },
    });
    void this.#dialogs.custom({
      title: "Invite your friend",
      content: [
        h(
          "p",
          null,
          "Send this link to your friend. When they open it, the game begins. You move first.",
        ),
        h("div", { class: "invite" }, h("code", { class: "invite__link" }, link), copy),
        h("p", { class: "muted" }, "Game code ", h("strong", null, code), " · keep this tab open."),
      ],
      choices: [{ label: "Look at the map while I wait", tone: "primary" }],
      cancel: 0,
    });
  }

  closeOverlays(): void {
    this.#dialogs.closeAll();
    this.#ui.town.close();
    this.#ui.hero.close();
    this.#ui.lobby.hide();
    this.#ui.enterGame();
  }

  ending(ending: Ending): Promise<void> {
    this.#dialogs.closeAll();
    return this.#ui.ending(ending);
  }

  turnBanner(player: PlayerId): void {
    const ui = this.#ui;
    this.#banners.show(
      ui.playerName(player),
      ui.isViewer(player) ? "Your turn" : "Their turn",
      playerColor(player),
    );
  }
}
